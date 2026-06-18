# BigQuery Release Notes Hub & Twitter Share Tool

A lightweight, modern web application that fetches, parses, and formats the official Google BigQuery release notes into an interactive dark-themed dashboard. Users can browse the updates, filter by type, search contents, and post updates directly to X (formerly Twitter) using visual character count tracking.

## 🚀 Key Features

* **Intelligent XML Parsing**: Google's feed clusters updates by date. The app's backend partitions daily updates on heading level boundaries so they display as separate, filterable cards.
* **Server-side Caching**: Parsed feed data is saved in memory. Subsequent page loads use the local cache to reduce latency and remote hits unless a hard refresh is explicitly triggered.
* **SSL Bypassing**: Configured to work smoothly behind corporate firewalls and custom proxies by using an unverified SSL context during network requests.
* **Client-side Search & Categories**: Instant, zero-latency full-text keyword searching and type-based category filtering (*Feature*, *Change*, *Announcement*, *Issue*, *Breaking*).
* **Multi-Select and Single-Card Tweet Drafts**:
  * *Single Card*: Click "Tweet Update" on any card to open a custom draft containing summary text and links.
  * *Multi-Select*: Toggle Multi-Select mode, check multiple cards, and compile them into a formatted multi-bullet summary tweet.
* **Character count progress meter**: Tracks draft lengths dynamically against X/Twitter's 280 character limit with visual indicators (green, orange, red).
* **Zero-config Share Intents**: Uses standard Web Intent redirects to compose draft posts directly on X/Twitter without needing to configure complex developer API tokens.

## 🛠️ Project Structure

```text
bq-release-notes-app/
├── app.py              # Flask server and XML parser
├── requirements.txt    # Python package dependencies
├── .gitignore          # Git exclusion rules
├── README.md           # Documentation
├── templates/
│   └── index.html      # Frontend HTML layout
└── static/
    ├── css/
    │   └── style.css   # Main dark theme styling stylesheet
    └── js/
        └── app.js      # Client controller and state manager
```

## ⚙️ Installation & Local Setup

### Prerequisites
* Python 3.8 or higher installed on your computer.
* Git installed on your computer.

### Step 1: Clone the Repository
Clone this repository to your local machine:
```bash
git clone https://github.com/juganinovan-gif/antigravity-event-talks-app.git
cd antigravity-event-talks-app
```

### Step 2: Install Dependencies
Install the required packages listed in `requirements.txt`:
```bash
pip install -r requirements.txt
```

### Step 3: Start the Application
Run the Flask server:
```bash
python app.py
```

### Step 4: Open in Web Browser
Open your browser and navigate to:
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

## 💻 Tech Stack
* **Backend**: Python Flask 3.x
* **Frontend**: Vanilla HTML5, Vanilla JavaScript (ES6), Vanilla CSS3 (custom CSS variables, grid, flexbox)
* **Fonts**: Outfit (headers), Inter (body/metadata) via Google Fonts
* **Icons**: Hand-crafted inline SVGs

## 📄 License
This project is licensed under the MIT License.
