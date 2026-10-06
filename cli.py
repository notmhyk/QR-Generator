"""
Command Line Interface (CLI) for Permanent QR Code Generator
Allows instant generation of non-expiring QR codes directly from your terminal.

Usage:
    python cli.py "https://example.com"
    python cli.py "https://mywebsite.com" -o my_qr.png --style rounded --fg "#4338ca"
    python cli.py --interactive
"""

import os
import argparse
from PIL import Image
import qr_generator

def main():
    parser = argparse.ArgumentParser(
        description="Generate free, permanent, non-expiring QR codes directly from the terminal.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python cli.py "https://github.com"
  python cli.py "https://portfolio.me" -o portfolio.png --fg "#2563eb" --style circle
  python cli.py "https://shop.com" --frame "SCAN TO SHOP" --fg "#e11d48"
  python cli.py --interactive
        """
    )
    parser.add_argument("link", nargs="?", default=None, help="The URL or text to encode into the QR code.")
    parser.add_argument("-o", "--output", default="qrcode.png", help="Output file path (default: qrcode.png)")
    parser.add_argument("--fg", default="#0f172a", help="Foreground / QR pattern color (hex, e.g. '#0f172a')")
    parser.add_argument("--bg", default="#ffffff", help="Background color (hex, e.g. '#ffffff')")
    parser.add_argument("--style", choices=["square", "rounded", "circle", "gapped", "vertical_bars", "horizontal_bars"], default="rounded", help="Pattern module shape style")
    parser.add_argument("--gradient", default=None, help="Second color for gradient effect (e.g. '#6366f1')")
    parser.add_argument("--gradient-type", choices=["none", "radial", "horizontal", "vertical"], default="none", help="Gradient type")
    parser.add_argument("--ec", choices=["L", "M", "Q", "H"], default="H", help="Error correction level (H recommended)")
    parser.add_argument("--logo", default=None, help="Optional image path to embed in the center of the QR code")
    parser.add_argument("--frame", default=None, help="Add a card frame with custom text banner below (e.g. 'SCAN ME')")
    parser.add_argument("--format", choices=["PNG", "JPEG", "WEBP", "SVG"], default="PNG", help="Image export format")
    parser.add_argument("--size", type=int, default=15, help="Box size / resolution multiplier (default: 15)")
    parser.add_argument("-i", "--interactive", action="store_true", help="Launch step-by-step interactive prompt mode")

    args = parser.parse_args()

    # Interactive prompt mode
    if args.interactive or not args.link:
        print("\n" + "="*50)
        print("  [+] Permanent Free QR Code Generator (CLI)")
        print("="*50)
        link = input("\n> Paste your link / text: ").strip()
        if not link:
            print("[!] No link provided. Exiting.")
            return

        out_name = input("Output filename [default: qrcode.png]: ").strip() or "qrcode.png"
        fg_col = input("QR Color (Hex code, default: #0f172a): ").strip() or "#0f172a"
        bg_col = input("Background Color (Hex code, default: #ffffff): ").strip() or "#ffffff"
        frame_msg = input("Frame label (e.g. 'SCAN ME' or press Enter to skip): ").strip() or None

        args.link = link
        args.output = out_name
        args.fg = fg_col
        args.bg = bg_col
        args.frame = frame_msg

    logo_img = None
    if args.logo and os.path.exists(args.logo):
        try:
            logo_img = Image.open(args.logo)
            print(f"[*] Loaded center logo from: {args.logo}")
        except Exception as e:
            print(f"[!] Warning: Could not open logo file: {e}")

    print(f"\n[*] Generating permanent static QR code for: {args.link}")
    
    img_bytes, mime = qr_generator.generate_qr(
        data=args.link,
        fg_color=args.fg,
        bg_color=args.bg,
        gradient_color=args.gradient,
        gradient_type=args.gradient_type,
        drawer_style=args.style,
        error_correction=args.ec,
        box_size=args.size,
        logo_file=logo_img,
        frame_text=args.frame,
        output_format=args.format
    )

    with open(args.output, "wb") as f:
        f.write(img_bytes)

    abs_path = os.path.abspath(args.output)
    print(f"[+] QR Code generated successfully!")
    print(f"[+] Saved to: {abs_path}")
    print(f"[*] Status: 100% Static & Permanent (No expiration, no redirect tracking)")


if __name__ == "__main__":
    main()
