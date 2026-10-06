"""
Flask Web Application for Permanent Non-Expiring QR Code Generator
Includes Landing Page, Interactive Studio, Customization Suite, and High-Res Exports.
"""

import os
import io
import base64
from flask import Flask, render_template, request, jsonify, send_file, Response
from PIL import Image
import qr_generator

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16 MB max for logo uploads

# Default preset themes for instant styling
PRESET_THEMES = [
    {
        "id": "classic_slate",
        "name": "Classic Slate",
        "fg_color": "#0f172a",
        "bg_color": "#ffffff",
        "gradient_color": None,
        "gradient_type": "none",
        "drawer_style": "rounded"
    },
    {
        "id": "cyber_neon",
        "name": "Cyber Neon",
        "fg_color": "#06b6d4",
        "bg_color": "#090d16",
        "gradient_color": "#a855f7",
        "gradient_type": "radial",
        "drawer_style": "circle"
    },
    {
        "id": "emerald_pro",
        "name": "Emerald Matrix",
        "fg_color": "#059669",
        "bg_color": "#f0fdf4",
        "gradient_color": "#10b981",
        "gradient_type": "vertical",
        "drawer_style": "rounded"
    },
    {
        "id": "sunset_vibe",
        "name": "Sunset Glow",
        "fg_color": "#e11d48",
        "bg_color": "#fff1f2",
        "gradient_color": "#f59e0b",
        "gradient_type": "horizontal",
        "drawer_style": "circle"
    },
    {
        "id": "royal_indigo",
        "name": "Royal Indigo",
        "fg_color": "#4338ca",
        "bg_color": "#ffffff",
        "gradient_color": "#6366f1",
        "gradient_type": "radial",
        "drawer_style": "rounded"
    },
    {
        "id": "pure_minimal",
        "name": "Pure Minimal",
        "fg_color": "#000000",
        "bg_color": "#ffffff",
        "gradient_color": None,
        "gradient_type": "none",
        "drawer_style": "square"
    }
]

@app.route('/')
def index():
    """Render the landing page and QR generator interface."""
    return render_template('index.html', presets=PRESET_THEMES)

@app.route('/api/generate', methods=['POST'])
def generate_api():
    """
    API endpoint to generate styled QR code and return base64 data URL.
    Supports both JSON and multipart/form-data (for logo upload).
    """
    try:
        # Check if request is multipart/form-data or JSON
        if request.content_type and 'multipart/form-data' in request.content_type:
            data = request.form.get('data', 'https://github.com')
            fg_color = request.form.get('fg_color', '#0f172a')
            bg_color = request.form.get('bg_color', '#ffffff')
            gradient_color = request.form.get('gradient_color') or None
            gradient_type = request.form.get('gradient_type', 'none')
            drawer_style = request.form.get('drawer_style', 'rounded')
            error_correction = request.form.get('error_correction', 'H')
            box_size = int(request.form.get('box_size', 12))
            frame_text = request.form.get('frame_text', '')
            frame_color = request.form.get('frame_color') or None
            output_format = request.form.get('format', 'PNG').upper()
            
            logo_file = None
            if 'logo' in request.files and request.files['logo'].filename != '':
                uploaded_logo = request.files['logo']
                logo_file = Image.open(uploaded_logo.stream)
        else:
            req_data = request.get_json(silent=True) or {}
            data = req_data.get('data', 'https://github.com')
            fg_color = req_data.get('fg_color', '#0f172a')
            bg_color = req_data.get('bg_color', '#ffffff')
            gradient_color = req_data.get('gradient_color') or None
            gradient_type = req_data.get('gradient_type', 'none')
            drawer_style = req_data.get('drawer_style', 'rounded')
            error_correction = req_data.get('error_correction', 'H')
            box_size = int(req_data.get('box_size', 12))
            frame_text = req_data.get('frame_text', '')
            frame_color = req_data.get('frame_color') or None
            output_format = req_data.get('format', 'PNG').upper()
            logo_file = None

        img_bytes, mime_type = qr_generator.generate_qr(
            data=data,
            fg_color=fg_color,
            bg_color=bg_color,
            gradient_color=gradient_color,
            gradient_type=gradient_type,
            drawer_style=drawer_style,
            error_correction=error_correction,
            box_size=box_size,
            border=2,
            logo_file=logo_file,
            frame_text=frame_text,
            frame_color=frame_color,
            output_format=output_format
        )

        b64_encoded = base64.b64encode(img_bytes).decode('utf-8')
        data_uri = f"data:{mime_type};base64,{b64_encoded}"

        return jsonify({
            "success": True,
            "data_uri": data_uri,
            "mime_type": mime_type,
            "format": output_format,
            "data": data,
            "is_permanent": True
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

@app.route('/api/download', methods=['POST', 'GET'])
def download_api():
    """
    Direct download endpoint for High-Resolution exports.
    """
    try:
        # Support both GET query params and POST form
        params = request.values
        data = params.get('data', 'https://github.com')
        fg_color = params.get('fg_color', '#0f172a')
        bg_color = params.get('bg_color', '#ffffff')
        gradient_color = params.get('gradient_color') or None
        gradient_type = params.get('gradient_type', 'none')
        drawer_style = params.get('drawer_style', 'rounded')
        error_correction = params.get('error_correction', 'H')
        # Box size up to 30 for high-res print quality
        box_size = int(params.get('box_size', 20))
        frame_text = params.get('frame_text', '')
        frame_color = params.get('frame_color') or None
        output_format = params.get('format', 'PNG').upper()
        filename = params.get('filename', 'permanent_qrcode')

        logo_file = None
        if 'logo' in request.files and request.files['logo'].filename != '':
            logo_file = Image.open(request.files['logo'].stream)

        img_bytes, mime_type = qr_generator.generate_qr(
            data=data,
            fg_color=fg_color,
            bg_color=bg_color,
            gradient_color=gradient_color,
            gradient_type=gradient_type,
            drawer_style=drawer_style,
            error_correction=error_correction,
            box_size=box_size,
            border=2,
            logo_file=logo_file,
            frame_text=frame_text,
            frame_color=frame_color,
            output_format=output_format
        )

        ext = output_format.lower()
        if ext == 'jpeg':
            ext = 'jpg'
        full_filename = f"{filename}.{ext}"

        return send_file(
            io.BytesIO(img_bytes),
            mimetype=mime_type,
            as_attachment=True,
            download_name=full_filename
        )
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    print(f"\n* OmniQR Studio running at: http://127.0.0.1:{port}\n")
    app.run(host='0.0.0.0', port=port, debug=False)

