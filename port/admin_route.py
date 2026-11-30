import os
import math
import uuid
import secrets
from functools import wraps
from datetime import datetime, timedelta
from flask_mail import Message
from flask import render_template,redirect,request,url_for,make_response,session,flash,jsonify,abort,current_app
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
from port import app,csrf,mail
from decimal import Decimal, InvalidOperation
from port.models import db, Admin, QuoteRequest, QuotePhoto, GalleryImage
from flask import send_from_directory




app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024  # 5 MB

ALLOWED_PREFS = {"contactless", "online_payments"}

# Allowed image formats for the gallery.
ALLOWED_GALLERY_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}

# Where uploaded gallery images will be stored.
GALLERY_FOLDER = os.path.join(
    app.root_path,
    "static",
    "uploads",
    "gallery"
)








def admin_required(view_function):
    """
    Protects dashboard routes.

    An admin must be logged in and their account must still be active.
    """
    @wraps(view_function)
    def wrapped_view(*args, **kwargs):

        admin_id = session.get("admin_id")

        if not admin_id:
            return redirect(url_for("admin_login"))

        admin = db.session.get(Admin, admin_id)

        if not admin or not admin.is_active:
            session.clear()
            flash("Please log in to continue.", "warning")
            return redirect(url_for("admin_login"))

        return view_function(*args, **kwargs)

    return wrapped_view


@app.get("/admin/quote-photo/<int:photo_id>")
@admin_required
def admin_quote_photo(photo_id):
    """Allow authenticated admins to view customer quote photos."""

    photo = db.session.get(QuotePhoto, photo_id)

    if not photo:
        abort(404)

    upload_folder = os.path.join(
        current_app.root_path,
        "static",
        "uploads",
        "quotes"
    )

    return send_from_directory(
        upload_folder,
        photo.stored_filename,
        mimetype=photo.mime_type,
        as_attachment=False,
        download_name=photo.original_filename
    )

def allowed_gallery_file(filename):
    """Checks the file extension before accepting an upload."""
    return (
        "." in filename
        and filename.rsplit(".", 1)[1].lower()
        in ALLOWED_GALLERY_EXTENSIONS
    )


def save_gallery_image(file):
    """
    Saves an uploaded image with a unique filename.

    The original filename is not used as the stored filename.
    """
    if not file or not file.filename:
        return None

    if not allowed_gallery_file(file.filename):
        raise ValueError("Please upload a JPG, JPEG, PNG, or WEBP image.")

    os.makedirs(GALLERY_FOLDER, exist_ok=True)

    extension = secure_filename(file.filename).rsplit(".", 1)[1].lower()
    unique_filename = f"{uuid.uuid4().hex}.{extension}"

    file.save(os.path.join(GALLERY_FOLDER, unique_filename))

    return unique_filename


def delete_gallery_file(filename):
    """Deletes a gallery image only from the gallery upload folder."""
    if not filename:
        return

    safe_name = os.path.basename(filename)
    file_path = os.path.join(GALLERY_FOLDER, safe_name)

    if os.path.isfile(file_path):
        os.remove(file_path)





def get_signed_in_admin():
    # Get the administrator ID stored after a successful login.
    admin_id = session.get("admin_id")

    # If no administrator is signed in, return None.
    if not admin_id:
        return None

    # Find the administrator record using the saved ID.
    admin = db.session.get(Admin, admin_id)

    # Return the administrator if the record still exists.
    return admin




@app.route("/admin/login/", methods=["GET", "POST"])
def admin_login():

    if session.get("admin_id"):
        admin = db.session.get(Admin, session["admin_id"])

        if admin and admin.is_active:
            return redirect(url_for("admin_dashboard"))

        session.clear()

    if request.method == "POST":

        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")

        admin = Admin.query.filter_by(email=email).first()

        if (
            admin
            and admin.is_active
            and admin.check_password(password)
        ):
            session.clear()
            session["admin_id"] = admin.id

            flash("Welcome back. You are now logged in.", "success")
            return redirect(url_for("admin_dashboard"))

        flash("Incorrect email or password.", "danger")

    return render_template("admin/login.html")


@app.post("/admin/logout/")
@admin_required
def admin_logout():


    session.clear()

    flash("You have been logged out.", "success")
    return redirect(url_for("admin_login"))







@app.get("/admin/")
@app.get("/admin/dashboard/")
@admin_required
def admin_dashboard():

    # Quote requests submitted through the quote form.
    quotes = (
        QuoteRequest.query
        .filter_by(submission_type="quote")
        .order_by(QuoteRequest.created_at.desc())
        .all()
    )

    # Contact messages submitted through the contact form.
    messages = (
        QuoteRequest.query
        .filter_by(submission_type="contact")
        .order_by(QuoteRequest.created_at.desc())
        .all()
    )

    # Gallery images.
    gallery_images = (
        GalleryImage.query
        .order_by(GalleryImage.sort_order.asc(), GalleryImage.created_at.desc())
        .all()
    )

    # Dashboard statistics.
    stats = {
        "total_quotes": len(quotes),
        "new_quotes": sum(1 for q in quotes if q.status == "new"),
        "total_messages": len(messages),
        "new_messages": sum(1 for m in messages if m.status == "new"),
        "total_gallery": len(gallery_images),
        "published_gallery": sum(
            1 for image in gallery_images if image.is_published
        ),
    }

    return render_template(
        "admin/dashboard.html",
        quotes=quotes,
        messages=messages,
        gallery_images=gallery_images,
        stats=stats,
        greeting="Admin Dashboard",
    )




@app.post("/admin/requests/<int:request_id>/status/")
@admin_required
def admin_update_request_status(request_id):



    item = db.session.get(QuoteRequest, request_id)

    if not item:
        abort(404)

    allowed_statuses = {
        "new",
        "contacted",
        "quoted",
        "booked",
        "completed",
        "declined",
        "read",
        "replied",
        "archived",
    }

    new_status = request.form.get("status", "").strip().lower()

    if new_status not in allowed_statuses:
        flash("That status is not valid.", "danger")
    else:
        item.status = new_status
        db.session.commit()
        flash("Status updated successfully.", "success")

    return redirect(url_for("admin_dashboard") + "#requests")



@app.post("/admin/requests/<int:request_id>/delete")
@admin_required
def admin_delete_request(request_id):
    """Delete a quote request or contact message."""

    # Apply the same admin authentication check
    # that you use in admin_update_request_status.

    item = QuoteRequest.query.get_or_404(request_id)

    # Collect uploaded photo paths before deleting database records
    photo_paths = []

    try:
        for photo in list(item.photos):
            photo_path = os.path.join(
                current_app.static_folder,
                "uploads",
                "quotes",
                os.path.basename(photo.stored_filename)
            )

            photo_paths.append(photo_path)

            # Explicitly delete the photo database record
            db.session.delete(photo)

        # Delete the quote or contact message
        db.session.delete(item)
        db.session.commit()

        # Remove uploaded files after successful database deletion
        for photo_path in photo_paths:
            try:
                if os.path.isfile(photo_path):
                    os.remove(photo_path)
            except OSError:
                current_app.logger.exception(
                    "Could not delete uploaded photo: %s",
                    photo_path
                )

        flash("Request deleted successfully.", "success")

    except Exception:
        db.session.rollback()

        current_app.logger.exception(
            "Could not delete customer request #%s",
            request_id
        )

        flash("Could not delete this request. Please try again.", "danger")

    return redirect(url_for("admin_dashboard"))


@app.post("/admin/gallery/add/")
@admin_required
def admin_gallery_add():



    title = request.form.get("title", "").strip()
    description = request.form.get("description", "").strip()
    alt_text = request.form.get("alt_text", "").strip()
    category = request.form.get("category", "").strip()
    image_type = request.form.get("image_type", "standard").strip()
    comparison_key = request.form.get("comparison_key", "").strip()

    allowed_categories = {
        "household",
        "furniture",
        "appliances",
        "garage",
        "yard",
        "moveout",
        "commercial",
    }

    allowed_image_types = {"standard", "before", "after"}

    if not title:
        flash("Please enter an image title.", "danger")
        return redirect(url_for("admin_dashboard") + "#gallery")

    if category not in allowed_categories:
        flash("Please select a valid gallery category.", "danger")
        return redirect(url_for("admin_dashboard") + "#gallery")

    if image_type not in allowed_image_types:
        flash("Please select a valid image type.", "danger")
        return redirect(url_for("admin_dashboard") + "#gallery")

    image_file = request.files.get("image")

    if not image_file or not image_file.filename:
        flash("Please select an image to upload.", "danger")
        return redirect(url_for("admin_dashboard") + "#gallery")

    try:
        filename = save_gallery_image(image_file)

        image = GalleryImage(
            title=title,
            description=description,
            alt_text=alt_text or title,
            filename=filename,
            category=category,
            image_type=image_type,
            comparison_key=comparison_key or None,
            is_featured=request.form.get("is_featured") == "on",
            is_published=request.form.get("is_published") == "on",
            sort_order=int(request.form.get("sort_order", 0) or 0),
        )

        db.session.add(image)
        db.session.commit()

        flash("Gallery image added successfully.", "success")

    except ValueError as error:
        flash(str(error), "danger")

    except (TypeError, ValueError):
        db.session.rollback()
        flash("Please enter a valid display order.", "danger")

    except Exception:
        db.session.rollback()
        current_app.logger.exception("Gallery upload failed.")
        flash("The image could not be saved. Please try again.", "danger")

    return redirect(url_for("admin_dashboard") + "#gallery")





@app.route("/admin/gallery/<int:image_id>/edit/", methods=["GET", "POST"])
@admin_required
def admin_gallery_edit(image_id):

    image = db.session.get(GalleryImage, image_id)

    if not image:
        abort(404)

    if request.method == "POST":


        allowed_categories = {
            "household",
            "furniture",
            "appliances",
            "garage",
            "yard",
            "moveout",
            "commercial",
        }

        allowed_image_types = {"standard", "before", "after"}

        category = request.form.get("category", "").strip()
        image_type = request.form.get("image_type", "standard").strip()

        if category not in allowed_categories or image_type not in allowed_image_types:
            flash("Please select valid image options.", "danger")
            return redirect(url_for("admin_gallery_edit", image_id=image.id))

        image.title = request.form.get("title", "").strip()
        image.description = request.form.get("description", "").strip()
        image.alt_text = request.form.get("alt_text", "").strip()
        image.category = category
        image.image_type = image_type
        image.comparison_key = (
            request.form.get("comparison_key", "").strip() or None
        )
        image.is_featured = request.form.get("is_featured") == "on"
        image.is_published = request.form.get("is_published") == "on"

        try:
            image.sort_order = int(request.form.get("sort_order", 0) or 0)
        except ValueError:
            flash("Display order must be a number.", "danger")
            return redirect(url_for("admin_gallery_edit", image_id=image.id))

        new_file = request.files.get("image")

        if new_file and new_file.filename:
            try:
                new_filename = save_gallery_image(new_file)
                old_filename = image.filename

                image.filename = new_filename
                db.session.commit()

                delete_gallery_file(old_filename)

            except ValueError as error:
                flash(str(error), "danger")
                return redirect(url_for("admin_gallery_edit", image_id=image.id))

            except Exception:
                db.session.rollback()
                current_app.logger.exception("Gallery image update failed.")
                flash("The image could not be updated.", "danger")
                return redirect(url_for("admin_gallery_edit", image_id=image.id))

        else:
            db.session.commit()

        flash("Gallery image updated successfully.", "success")
        return redirect(url_for("admin_dashboard") + "#gallery")

    return render_template("admin/gallery_edit.html", image=image)





@app.post("/admin/gallery/<int:image_id>/delete/")
@admin_required
def admin_gallery_delete(image_id):



    image = db.session.get(GalleryImage, image_id)

    if not image:
        abort(404)

    filename = image.filename

    try:
        db.session.delete(image)
        db.session.commit()

        delete_gallery_file(filename)

        flash("Gallery image deleted successfully.", "success")

    except Exception:
        db.session.rollback()
        current_app.logger.exception("Gallery image deletion failed.")
        flash("The image could not be deleted.", "danger")

    return redirect(url_for("admin_dashboard") + "#gallery")





@app.post("/admin/account/password/")
@admin_required
def admin_change_password():



    admin = db.session.get(Admin, session["admin_id"])

    current_password = request.form.get("current_password", "")
    new_password = request.form.get("new_password", "")
    confirm_password = request.form.get("confirm_password", "")

    if not admin.check_password(current_password):
        flash("Your current password is incorrect.", "danger")

    elif len(new_password) < 10:
        flash("Your new password must be at least 10 characters.", "danger")

    elif new_password != confirm_password:
        flash("The new passwords do not match.", "danger")

    else:
        admin.set_password(new_password)
        db.session.commit()

        flash("Your password has been changed.", "success")

    return redirect(url_for("admin_dashboard") + "#account")