from datetime import datetime,timezone
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash

db=SQLAlchemy()






class QuoteRequest(db.Model):

    __tablename__ = "quote_requests"

    id = db.Column(db.Integer, primary_key=True)

    # Customer information
    full_name = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(30), nullable=False)
    email = db.Column(db.String(150), nullable=True)

    # Job information
    service = db.Column(db.String(120), nullable=False)
    location = db.Column(db.String(255), nullable=False)
    preferred_date = db.Column(db.Date, nullable=True)
    message = db.Column(db.Text, nullable=True)

    # Identifies which form submitted the request.
    # Possible values: quote or contact
    submission_type = db.Column(
        db.String(20),
        nullable=False,
        default="quote"
    )

    # Admin workflow
    status = db.Column(
        db.String(30),
        nullable=False,
        default="new"
    )

    # Optional internal admin notes
    admin_notes = db.Column(db.Text, nullable=True)

    # Tracks when the request was submitted
    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    # One request can have multiple uploaded photos.
    photos = db.relationship(
        "QuotePhoto",
        back_populates="quote",
        cascade="all, delete-orphan",
        lazy=True
    )

    def __repr__(self):
        return f"<QuoteRequest {self.full_name} - {self.status}>"


# ============================================
# 2. QUOTE PHOTO MODEL
# ============================================

class QuotePhoto(db.Model):

    __tablename__ = "quote_photos"

    id = db.Column(db.Integer, primary_key=True)

    # Connects the photo to its quote request
    quote_id = db.Column(
        db.Integer,
        db.ForeignKey("quote_requests.id"),
        nullable=False,
        index=True
    )

    # Original name supplied by the customer
    original_filename = db.Column(
        db.String(255),
        nullable=False
    )

    # Safe, unique filename saved on the server
    stored_filename = db.Column(
        db.String(255),
        nullable=False,
        unique=True
    )

    mime_type = db.Column(db.String(100), nullable=True)

    file_size = db.Column(db.Integer, nullable=True)

    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    # Relationship back to the quote
    quote = db.relationship(
        "QuoteRequest",
        back_populates="photos"
    )

    def __repr__(self):
        return f"<QuotePhoto {self.stored_filename}>"


# ============================================
# 3. GALLERY IMAGE MODEL
# ============================================

class GalleryImage(db.Model):

    __tablename__ = "gallery_images"

    id = db.Column(db.Integer, primary_key=True)

    # Image information
    title = db.Column(db.String(150), nullable=False)

    description = db.Column(db.Text, nullable=True)

    # Example: garage_before.webp
    filename = db.Column(
        db.String(255),
        nullable=False,
        unique=True
    )

    alt_text = db.Column(db.String(255), nullable=True)

    # Available categories:
    # household, furniture, appliances, garage,
    # yard, moveout, commercial
    category = db.Column(
        db.String(50),
        nullable=False,
        index=True
    )

    # standard = ordinary gallery image
    # before = before-cleanout photo
    # after = after-cleanout photo
    image_type = db.Column(
        db.String(20),
        nullable=False,
        default="standard"
    )

    # Images from the same job share a comparison key.
    # Example: garage-cleanout-01
    comparison_key = db.Column(
        db.String(100),
        nullable=True,
        index=True
    )

    # Controls the featured slider
    is_featured = db.Column(
        db.Boolean,
        nullable=False,
        default=False
    )

    # Controls whether the image appears publicly
    is_published = db.Column(
        db.Boolean,
        nullable=False,
        default=True
    )

    # Controls display order
    sort_order = db.Column(
        db.Integer,
        nullable=False,
        default=0
    )

    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    def __repr__(self):
        return f"<GalleryImage {self.title}>"


# ============================================
# 4. ADMIN MODEL
# ============================================

class Admin(db.Model):

    __tablename__ = "admins"

    id = db.Column(db.Integer, primary_key=True)

    # Admin login credentials
    email = db.Column(
        db.String(150),
        unique=True,
        nullable=False,
        index=True
    )

    password_hash = db.Column(
        db.String(255),
        nullable=False
    )

    # Controls whether the admin can log in
    is_active = db.Column(
        db.Boolean,
        nullable=False,
        default=True
    )

    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    # Securely hash a new password
    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    # Check a password during login
    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def __repr__(self):
        return f"<Admin {self.email}>"




