# ⚡ OmniQR — Permanent, Free & Non-Expiring QR Code Generator

> **100% Static Direct Encoding • Never Expires • Unlimited Scans • No Subscription Traps**

OmniQR is a modern Python web application and CLI suite that lets you paste any link or raw data and instantly generate production-ready, styled QR codes with lifetime validity.

---

## 🌟 Key Features

- 🔒 **Zero Expiration Guarantee:** Encodes data directly into standard ISO/IEC 18004 2D matrices (static). No middleman redirection URL that expires after a 14-day trial.
- 🎨 **Rich Customization Studio:**
  - **Module Shapes:** Rounded dots, Circle dots, Classic Square, Gapped tiles, Vertical bars.
  - **Color & Gradients:** Single solid colors or dual-tone radial, horizontal, and vertical gradients.
  - **Center Logo & Icons:** Upload custom logos or pick from built-in web, link, star, shopping, and social icons.
  - **Frame & CTA Banners:** Add card frames with custom "SCAN ME" or custom action badges.
  - **Error Correction:** High resilience (Level H - 30%) by default so logos scan seamlessly.
- 🚀 **Export in Multiple Formats:**
  - **High-Resolution PNG** (up to 2400×2400 px, 300 DPI for print).
  - **Scalable Vector SVG** (lossless scaling for posters and billboards).
  - **JPG & WEBP** options.
  - **1-Click Copy Image to Clipboard** and **Direct Print**.
- 📱 **Multi-Data Types:**
  - Website URLs (`https://`)
  - Plain Text / Notes
  - Wi-Fi Network Credentials (auto-connect for smartphones)
  - vCard Digital Contact Cards
  - Email (`mailto:`)
  - Phone Numbers (`tel:`)
- 💻 **Dual Mode:** Use the interactive web interface or terminal CLI.

---

## 🛠️ Installation & Setup

1. **Install Python Dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

2. **Launch the Web Studio:**
   ```bash
   python app.py
   ```
   Or double-click `run.bat` on Windows.

3. **Open in Browser:**
   Navigate to [http://127.0.0.1:5000](http://127.0.0.1:5000)

---

## 💻 Command Line Interface (CLI) Usage

You can also generate QR codes directly from the terminal without launching the web server:

```bash
# Basic Link
python cli.py "https://yourwebsite.com"

# Custom Output File & Colors
python cli.py "https://portfolio.dev" -o portfolio_qr.png --fg "#4338ca" --style rounded

# With Frame Banner & Radial Gradient
python cli.py "https://store.com" --frame "SCAN TO SHOP" --fg "#06b6d4" --gradient "#a855f7" --gradient-type radial

# Interactive Prompt Mode
python cli.py --interactive
```

---

## 📁 Project Structure

```
NFC/
├── app.py                  # Flask Web Server & REST API endpoints
├── cli.py                  # Command-line utility for instant terminal generation
├── qr_generator.py         # Core QR code engine (PIL, Styled modules, frames, SVG)
├── requirements.txt        # Python package dependencies
├── run.bat                 # One-click Windows runner
├── static/
│   ├── css/
│   │   └── style.css       # Design system, glassmorphism & responsive CSS
│   └── js/
│       └── app.js          # Interactive studio, live preview & clipboard logic
└── templates/
    └── index.html          # Modern landing page & QR Studio interface
```

---

## 📄 License
Open-source under the MIT License. Free forever for personal and commercial projects.
