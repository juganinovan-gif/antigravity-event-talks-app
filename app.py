import os
import re
import xml.etree.ElementTree as ET
import urllib.request
import hashlib
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Simple in-memory cache
cache = {
    "data": None,
    "last_updated": None
}

def parse_release_notes(xml_data):
    root = ET.fromstring(xml_data)
    
    # Namespace for Atom feed
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    updates = []
    
    for entry in root.findall('atom:entry', ns):
        date_str = "Unknown Date"
        title_elem = entry.find('atom:title', ns)
        if title_elem is not None and title_elem.text:
            date_str = title_elem.text.strip()
            
        updated_raw = ""
        updated_elem = entry.find('atom:updated', ns)
        if updated_elem is not None and updated_elem.text:
            updated_raw = updated_elem.text.strip()
            
        link_elem = entry.find('atom:link', ns)
        link = link_elem.attrib.get('href', '') if link_elem is not None else ""
        
        content_elem = entry.find('atom:content', ns)
        if content_elem is not None and content_elem.text:
            content_html = content_elem.text
            
            # Split the HTML content into sections by <h3> tags
            parts = re.split(r'(<h3>.*?</h3>)', content_html)
            
            # If parts[0] has non-whitespace text, add it as a general update
            if parts[0].strip():
                body_clean = parts[0].strip()
                plain_text = re.sub(r'<[^>]+>', '', body_clean)
                plain_text = re.sub(r'\s+', ' ', plain_text).strip()
                update_id = hashlib.md5(f"{date_str}-Update-{body_clean[:50]}".encode('utf-8')).hexdigest()
                updates.append({
                    'id': update_id,
                    'date': date_str,
                    'updated': updated_raw,
                    'type': 'Update',
                    'content_html': body_clean,
                    'content_text': plain_text,
                    'link': link
                })
                
            for i in range(1, len(parts), 2):
                h3_tag = parts[i]
                body_tag = parts[i+1] if i+1 < len(parts) else ""
                
                # Extract text inside <h3>...</h3>
                type_match = re.search(r'<h3>(.*?)</h3>', h3_tag)
                update_type = type_match.group(1) if type_match else "Update"
                
                body_clean = body_tag.strip()
                if not body_clean:
                    continue
                
                update_id = hashlib.md5(f"{date_str}-{update_type}-{body_clean[:50]}".encode('utf-8')).hexdigest()
                
                # Strip HTML for X/Twitter sharing text
                plain_text = re.sub(r'<[^>]+>', '', body_clean)
                plain_text = re.sub(r'\s+', ' ', plain_text).strip()
                
                updates.append({
                    'id': update_id,
                    'date': date_str,
                    'updated': updated_raw,
                    'type': update_type,
                    'content_html': body_clean,
                    'content_text': plain_text,
                    'link': link
                })
                
    return updates

def fetch_feed():
    import ssl
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    req = urllib.request.Request(
        url, 
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
    )
    context = ssl._create_unverified_context()
    with urllib.request.urlopen(req, timeout=10, context=context) as response:
        xml_data = response.read()
    return parse_release_notes(xml_data)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    if force_refresh or cache["data"] is None:
        try:
            notes = fetch_feed()
            cache["data"] = notes
            cache["last_updated"] = True
        except Exception as e:
            if cache["data"] is not None:
                return jsonify({
                    "success": False,
                    "error": str(e),
                    "notes": cache["data"],
                    "cached": True
                }), 200
            return jsonify({
                "success": False,
                "error": str(e),
                "notes": []
            }), 500
            
    return jsonify({
        "success": True,
        "notes": cache["data"],
        "cached": cache["data"] is not None and not force_refresh
    })

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
