"""
QR Code Generation Engine
Provides core logic for creating permanent, non-expiring static QR codes
with extensive customization: colors, gradients, module shapes, logos, and frame banners.
"""

import io
import os
import base64
from typing import Optional, Tuple
from PIL import Image, ImageDraw, ImageFont, ImageOps
import qrcode
from qrcode.constants import ERROR_CORRECT_L, ERROR_CORRECT_M, ERROR_CORRECT_Q, ERROR_CORRECT_H
from qrcode.image.styledpil import StyledPilImage
from qrcode.image.styles.moduledrawers.pil import (
    SquareModuleDrawer,
    RoundedModuleDrawer,
    CircleModuleDrawer,
    GappedSquareModuleDrawer,
    VerticalBarsDrawer,
    HorizontalBarsDrawer
)
from qrcode.image.styles.colormasks import (
    SolidFillColorMask,
    RadialGradiantColorMask,
    HorizontalGradiantColorMask,
    VerticalGradiantColorMask
)
import qrcode.image.svg

ERROR_CORRECTION_MAP = {
    'L': ERROR_CORRECT_L,
    'M': ERROR_CORRECT_M,
    'Q': ERROR_CORRECT_Q,
    'H': ERROR_CORRECT_H
}

DRAWER_MAP = {
    'square': SquareModuleDrawer,
    'rounded': RoundedModuleDrawer,
    'circle': CircleModuleDrawer,
    'gapped': GappedSquareModuleDrawer,
    'vertical_bars': VerticalBarsDrawer,
    'horizontal_bars': HorizontalBarsDrawer
}

def hex_to_rgb(hex_str: str) -> Tuple[int, int, int]:
    """Convert hex color string (e.g. #1E293B or 1E293B) to RGB tuple."""
    hex_str = hex_str.lstrip('#')
    if len(hex_str) == 3:
        hex_str = ''.join([c * 2 for c in hex_str])
    if len(hex_str) != 6:
        return (0, 0, 0)
    try:
        return tuple(int(hex_str[i:i+2], 16) for i in (0, 2, 4))
    except ValueError:
        return (0, 0, 0)

def generate_qr(
    data: str,
    fg_color: str = "#0f172a",
    bg_color: str = "#ffffff",
    gradient_color: Optional[str] = None,
    gradient_type: str = "none",
    drawer_style: str = "rounded",
    error_correction: str = "H",
    box_size: int = 15,
    border: int = 2,
    logo_file: Optional[Image.Image] = None,
    logo_bg: bool = True,
    frame_text: Optional[str] = None,
    frame_color: Optional[str] = None,
    output_format: str = "PNG"
) -> Tuple[bytes, str]:
    """
    Generate a styled QR code.
    Returns a tuple of (image_bytes, mime_type).
    """
    if not data or not data.strip():
        data = "https://github.com"

    ec_level = ERROR_CORRECTION_MAP.get(error_correction.upper(), ERROR_CORRECT_H)
    
    # Handle SVG export
    if output_format.upper() == "SVG":
        qr = qrcode.QRCode(
            version=None,
            error_correction=ec_level,
            box_size=box_size,
            border=border,
            image_factory=qrcode.image.svg.SvgPathImage
        )
        qr.add_data(data)
        qr.make(fit=True)
        img = qr.make_image(fill_color=fg_color, back_color=bg_color)
        buf = io.BytesIO()
        img.save(buf)
        return buf.getvalue(), "image/svg+xml"

    # Setup base QR Code
    qr = qrcode.QRCode(
        version=None,
        error_correction=ec_level,
        box_size=box_size,
        border=border
    )
    qr.add_data(data)
    qr.make(fit=True)

    fg_rgb = hex_to_rgb(fg_color)
    bg_rgb = hex_to_rgb(bg_color)

    drawer_cls = DRAWER_MAP.get(drawer_style.lower(), RoundedModuleDrawer)
    module_drawer = drawer_cls()

    # Color mask selection
    if gradient_color and gradient_type != "none":
        grad_rgb = hex_to_rgb(gradient_color)
        if gradient_type == "radial":
            color_mask = RadialGradiantColorMask(back_color=bg_rgb, center_color=fg_rgb, edge_color=grad_rgb)
        elif gradient_type == "horizontal":
            color_mask = HorizontalGradiantColorMask(back_color=bg_rgb, left_color=fg_rgb, right_color=grad_rgb)
        elif gradient_type == "vertical":
            color_mask = VerticalGradiantColorMask(back_color=bg_rgb, top_color=fg_rgb, bottom_color=grad_rgb)
        else:
            color_mask = SolidFillColorMask(back_color=bg_rgb, front_color=fg_rgb)
    else:
        color_mask = SolidFillColorMask(back_color=bg_rgb, front_color=fg_rgb)

    # Generate Styled PIL image
    img = qr.make_image(
        image_factory=StyledPilImage,
        module_drawer=module_drawer,
        color_mask=color_mask
    ).convert("RGBA")

    # Embed Center Logo if provided
    if logo_file:
        try:
            logo = logo_file.convert("RGBA")
            # Determine logo size (max ~22% of QR width to ensure readability)
            qr_w, qr_h = img.size
            max_logo_dim = int(qr_w * 0.22)
            logo.thumbnail((max_logo_dim, max_logo_dim), Image.Resampling.LANCZOS)
            
            logo_w, logo_h = logo.size
            pos_x = (qr_w - logo_w) // 2
            pos_y = (qr_h - logo_h) // 2

            if logo_bg:
                # Add a rounded background badge behind the logo for contrast
                pad = max(6, int(max_logo_dim * 0.12))
                badge_box = [pos_x - pad, pos_y - pad, pos_x + logo_w + pad, pos_y + logo_h + pad]
                
                badge_layer = Image.new("RGBA", img.size, (255, 255, 255, 0))
                draw_badge = ImageDraw.Draw(badge_layer)
                # Match background or clean white badge
                draw_badge.rounded_rectangle(badge_box, radius=pad * 1.2, fill=bg_rgb + (255,), outline=fg_rgb + (80,), width=2)
                img = Image.alpha_composite(img, badge_layer)

            # Paste logo with alpha mask
            img.paste(logo, (pos_x, pos_y), mask=logo)
        except Exception as e:
            print(f"Error applying logo: {e}")

    # Add Frame Banner / Call to Action if requested
    if frame_text and frame_text.strip():
        img = add_frame_banner(img, frame_text.strip(), fg_rgb, bg_rgb, frame_color)

    # Format export
    buf = io.BytesIO()
    fmt = output_format.upper()
    if fmt == "JPEG" or fmt == "JPG":
        rgb_img = Image.new("RGB", img.size, bg_rgb)
        rgb_img.paste(img, mask=img.split()[3])
        rgb_img.save(buf, format="JPEG", quality=95)
        mime = "image/jpeg"
    elif fmt == "WEBP":
        img.save(buf, format="WEBP", quality=95)
        mime = "image/webp"
    else:
        img.save(buf, format="PNG")
        mime = "image/png"

    return buf.getvalue(), mime

def add_frame_banner(
    base_img: Image.Image,
    text: str,
    fg_rgb: Tuple[int, int, int],
    bg_rgb: Tuple[int, int, int],
    frame_color: Optional[str] = None
) -> Image.Image:
    """Surrounds the QR with an elegant phone-like or card frame with a CTA banner below."""
    w, h = base_img.size
    banner_h = int(h * 0.2)
    border_pad = int(w * 0.08)
    
    total_w = w + (border_pad * 2)
    total_h = h + (border_pad * 2) + banner_h

    f_color = hex_to_rgb(frame_color) if frame_color else fg_rgb
    
    # Create framed canvas
    framed = Image.new("RGBA", (total_w, total_h), (255, 255, 255, 0))
    draw = ImageDraw.Draw(framed)

    # Draw Outer Card Shape
    card_box = [0, 0, total_w - 1, total_h - 1]
    corner_r = int(total_w * 0.06)
    draw.rounded_rectangle(card_box, radius=corner_r, fill=bg_rgb + (255,), outline=f_color + (180,), width=max(3, int(total_w * 0.008)))

    # Paste QR in center of top area
    framed.paste(base_img, (border_pad, border_pad), mask=base_img.split()[3])

    # Draw CTA Banner Button
    btn_w = int(total_w * 0.8)
    btn_h = int(banner_h * 0.65)
    btn_x0 = (total_w - btn_w) // 2
    btn_y0 = h + border_pad + int((banner_h - btn_h) / 2)
    btn_box = [btn_x0, btn_y0, btn_x0 + btn_w, btn_y0 + btn_h]
    
    draw.rounded_rectangle(btn_box, radius=btn_h // 2, fill=f_color + (255,))

    # Choose font and contrast text color
    luminance = (0.299 * f_color[0] + 0.587 * f_color[1] + 0.114 * f_color[2]) / 255
    text_color = (255, 255, 255, 255) if luminance < 0.5 else (0, 0, 0, 255)

    # Try loading a scalable TTF font or default
    font_size = max(14, int(btn_h * 0.45))
    font = None
    # Common system font paths on Windows
    win_fonts = [
        "C:\\Windows\\Fonts\\segoeuib.ttf",
        "C:\\Windows\\Fonts\\arialbd.ttf",
        "C:\\Windows\\Fonts\\calibrib.ttf",
        "C:\\Windows\\Fonts\\arial.ttf"
    ]
    for fp in win_fonts:
        if os.path.exists(fp):
            try:
                font = ImageFont.truetype(fp, font_size)
                break
            except Exception:
                continue
    if not font:
        font = ImageFont.load_default()

    # Get text bounding box for precise centering
    try:
        bbox = draw.textbbox((0, 0), text, font=font)
        tw = bbox[2] - bbox[0]
        th = bbox[3] - bbox[1]
    except Exception:
        tw, th = len(text) * (font_size * 0.6), font_size

    tx = btn_x0 + (btn_w - tw) / 2
    ty = btn_y0 + (btn_h - th) / 2 - 2

    draw.text((tx, ty), text, font=font, fill=text_color)
    return framed
