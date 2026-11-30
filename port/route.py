import os
import re
import uuid
from datetime import datetime
from flask_mail import Message
from pathlib import Path
from flask import render_template,redirect,request,url_for,make_response,session,flash,jsonify,current_app
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
from port import app,csrf,mail
from port.models import db, GalleryImage,QuoteRequest, QuotePhoto
from port.form import ContactForm
from port.emails import send_quote_emails, send_contact_emails



@app.context_processor
def seo_defaults():
    return {"SITE_URL": "https://apexservicegroup.ca"}   # no trailing slash




BUSINESS_EMAIL = "apexservicegroup.ca@gmail.com"




 
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")







# ============================================
# FORM CONFIGURATION
# ============================================

# Where customer-uploaded quote photos will be saved.
QUOTE_UPLOAD_FOLDER = Path("static/uploads/quotes")

# Maximum size of one photo: 5 MB.
MAX_PHOTO_SIZE = 5 * 1024 * 1024

# Maximum number of photos per quote.
MAX_PHOTOS = 3

# Allowed image types.
ALLOWED_PHOTO_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}

# Contact form topics.
CONTACT_TOPICS = {
    "General question",
    "Change or reschedule a booking",
    "Business or property manager inquiry",
    "Youth mission or partnership",
    "Feedback or a concern",
    "Other",
}


# ============================================
# CLEAN FORM INPUT
# ============================================

def clean(value, max_length):
    """Remove unnecessary spaces and limit submitted text."""
    return (value or "").strip()[:max_length]


# ============================================
# SAVE CUSTOMER PHOTOS
# ============================================


def save_quote_photos(quote, uploaded_files):

    photos = [
        photo for photo in uploaded_files
        if photo and photo.filename
    ]

    if len(photos) > MAX_PHOTOS:
        return "You can upload a maximum of 3 photos."

    validated_photos = []

    # First validate every photo before saving any.
    for photo in photos:

        mime_type = photo.mimetype

        if mime_type not in ALLOWED_PHOTO_TYPES:
            return "Only JPG, PNG and WebP images are allowed."

        data = photo.read()

        if not data or len(data) > MAX_PHOTO_SIZE:
            return "Each photo must be smaller than 5 MB."

        validated_photos.append((photo, data, mime_type))

    upload_folder = Path(current_app.root_path) / QUOTE_UPLOAD_FOLDER
    upload_folder.mkdir(parents=True, exist_ok=True)

    # Now save the validated photos.
    for photo, data, mime_type in validated_photos:

        extension = ALLOWED_PHOTO_TYPES[mime_type]
        stored_filename = f"{uuid.uuid4().hex}{extension}"

        original_filename = secure_filename(
            photo.filename
        )[:255] or "customer-upload"

        file_path = upload_folder / stored_filename

        with open(file_path, "wb") as file:
            file.write(data)

        db.session.add(
            QuotePhoto(
                quote=quote,
                original_filename=original_filename,
                stored_filename=stored_filename,
                mime_type=mime_type,
                file_size=len(data),
            )
        )

    return None






@app.get('/')
def home():
    return render_template('guest/index.html')


@app.get('/home2/')
def home2():
    return render_template('guest/index2.html')


@app.get('/about/')
def about():
    return render_template('guest/about.html')

@app.get('/gallery/')
def gallery():

    # Get published gallery images from the database.
    # Images are ordered by sort_order first, then newest first.
    works = GalleryImage.query.filter_by(
        is_published=True
    ).order_by(
        GalleryImage.sort_order.asc(),
        GalleryImage.created_at.desc()
    ).all()

    return render_template(
        'guest/gallery.html',
        works=works
    )


@app.get('/services/')
def services():
    return render_template('guest/services.html')

@app.get('/privacy/')
def privacy():
    return render_template('guest/privacy.html')

@app.get('/terms/')
def terms():
    return render_template('guest/terms.html')

@app.get('/areas/')
def areas():
    return render_template('guest/areas.html')

@app.get('/contact/')
def contact():
    return render_template('guest/contact.html')



@app.post("/contact/message")
def contact_message():

    form = request.form

    # ----------------------------------------
    # 1. Honeypot spam protection
    # ----------------------------------------
    if form.get("website"):
        return jsonify(ok=True)

    # ----------------------------------------
    # 2. Read and clean form information
    # ----------------------------------------
    name = clean(form.get("full_name"), 120)
    email = clean(form.get("email"), 150)
    phone = clean(form.get("phone"), 30)
    topic = clean(form.get("topic"), 120)
    method = clean(form.get("contact_method"), 30) or "Email"
    message = clean(form.get("message"), 1000)

    # ----------------------------------------
    # 3. Validate submitted information
    # ----------------------------------------
    if (
        len(name) < 2
        or not email
        or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email)
        or topic not in CONTACT_TOPICS
        or len(message) < 10
        or method not in {"Email", "Phone call", "Text message"}
    ):
        return jsonify(
            ok=False,
            error="Please check the form and try again."
        ), 400

    # ----------------------------------------
    # 4. Create a contact submission
    # ----------------------------------------
    contact_request = QuoteRequest(
        full_name=name,
        email=email,
        phone=phone or "Not provided",

        # These fields are required by your model.
        service=topic,
        location="Not provided",

        message=(
            f"Topic: {topic}\n"
            f"Preferred contact method: {method}\n\n"
            f"{message}"
        ),

        submission_type="contact",
        status="new",
    )

    try:
        db.session.add(contact_request)
        db.session.commit()

        # Emails: customer acknowledgment + alert to the client (runs in the background)
        send_contact_emails(
            ref=contact_request.id,
            name=name,
            email=email,
            phone=phone,
            topic=topic,
            method=method,
            message=message,
        )

        return jsonify(
            ok=True,
            message="Your message has been received. Thank you!"
        )

    except Exception:
        db.session.rollback()

        current_app.logger.exception(
            "Contact form database submission failed"
        )

        return jsonify(
            ok=False,
            error="We could not save your message. Please try again."
        ), 500





@app.post("/quote")
def quote():

    form = request.form

    # ----------------------------------------
    # 1. Honeypot spam protection
    # ----------------------------------------
    if form.get("website"):
        return jsonify(ok=True)

    # ----------------------------------------
    # 2. Read and clean form information
    # ----------------------------------------
    name = clean(form.get("full_name"), 120)
    phone = clean(form.get("phone"), 30)
    email = clean(form.get("email"), 150)
    service = clean(form.get("service"), 120)
    location = clean(form.get("location"), 255)
    date_value = clean(form.get("preferred_date"), 20)
    message = clean(form.get("message"), 2000)

    # ----------------------------------------
    # 3. Validate required fields
    # ----------------------------------------
    if (
        len(name) < 2
        or not phone
        or not service
        or not location
    ):
        return jsonify(
            ok=False,
            error="Please complete all required fields."
        ), 400

    # Validate email if the customer supplied one.
    if email and not re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+",
        email
    ):
        return jsonify(
            ok=False,
            error="Please enter a valid email address."
        ), 400

    # ----------------------------------------
    # 4. Convert preferred date into a Date object
    # ----------------------------------------
    preferred_date = None

    if date_value:
        try:
            preferred_date = datetime.strptime(
                date_value,
                "%Y-%m-%d"
            ).date()

        except ValueError:
            return jsonify(
                ok=False,
                error="Please select a valid preferred date."
            ), 400

    # ----------------------------------------
    # 5. Create the quote request
    # ----------------------------------------
    quote_request = QuoteRequest(
        full_name=name,
        phone=phone,
        email=email or None,
        service=service,
        location=location,
        preferred_date=preferred_date,
        message=message or None,
        submission_type="quote",
        status="new",
    )

    saved_files = []

    try:

        # Add the request first so it has a database ID.
        db.session.add(quote_request)
        db.session.flush()

        # ------------------------------------
        # 6. Save uploaded customer photos
        # ------------------------------------
        uploaded_photos = request.files.getlist("photos")

        photo_error = save_quote_photos(
            quote_request,
            uploaded_photos
        )

        if photo_error:
            db.session.rollback()

            return jsonify(
                ok=False,
                error=photo_error
            ), 400

        # ------------------------------------
        # 7. Save everything to the database
        # ------------------------------------
        db.session.commit()

                # Emails: customer acknowledgment (if they gave an email) + alert to the client
        send_quote_emails(
            ref=quote_request.id,
            name=name,
            phone=phone,
            email=email,
            service=service,
            location=location,
            preferred_date=preferred_date,
            message=message,
            photo_count=sum(1 for p in uploaded_photos if p and p.filename),
        )

        return jsonify(
            ok=True,
            message="Your quote request has been received. Thank you!"
        )

    except Exception:

        db.session.rollback()

        current_app.logger.exception(
            "Quote form database submission failed"
        )

        return jsonify(
            ok=False,
            error="We could not save your quote request. Please try again."
        ), 500
    



