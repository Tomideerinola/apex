import re
import os
import threading
import time
from datetime import datetime
from markupsafe import Markup, escape
from zoneinfo import ZoneInfo
from flask import current_app, render_template, url_for
from flask_mail import Message
from port import mail



def _embed_apex_logo(msg):
    """Embed the Apex logo into an email using Content-ID."""

    logo_path = os.path.join(
        current_app.static_folder,
        "images",
        "apex_logo_email.png"
    )

    try:
        with open(logo_path, "rb") as logo:
            msg.attach(
                "logo.png",
                "image/png",
                logo.read(),
                "inline",
                headers={
                    "Content-ID": "<apexlogo>",
                    "X-Attachment-Id": "apexlogo",
                },
            )

    except OSError:
        current_app.logger.warning(
            "Email logo not found at %s",
            logo_path
        )

    return msg



def _one_line(value, limit=80):
    """Strip line breaks so user text can never inject email headers."""
    return re.sub(r"[\r\n]+", " ", value or "").strip()[:limit]


def _deliver(app, messages):
    """Runs in a background thread. Retries, logs, and never raises."""
    with app.app_context():
        for msg in messages:
            for attempt in (1, 2, 3):
                try:
                    mail.send(msg)
                    break
                except Exception:
                    app.logger.exception("Email to %s failed (attempt %s/3)", msg.recipients, attempt)
                    if attempt < 3:
                        time.sleep(2 * attempt)


def _dispatch(messages):
    app = current_app._get_current_object()
    if not messages:
        return
    if not app.config.get("MAIL_SUPPRESS_SEND") and not app.config.get("MAIL_USERNAME"):
        app.logger.warning("Email skipped: MAIL_USERNAME / MAIL_PASSWORD are not set.")
        return
    threading.Thread(target=_deliver, args=(app, messages), daemon=True).start()


def _ack_message(*, to, subject, heading, preheader, name, rows, steps, ref):
    """Customer acknowledgment, HTML + plain-text versions."""
    c = current_app.config
    ctx = dict(
        business_name=c["BUSINESS_NAME"], phone=c["BUSINESS_PHONE"], phone_tel=c["BUSINESS_PHONE_TEL"],
        business_email=c["BUSINESS_EMAIL"], site_url=c["SITE_URL"], promise=c["MAIL_REPLY_PROMISE"],
        heading=heading, preheader=preheader, name=name, rows=rows, steps=steps, ref=ref,
    )
    msg = Message(subject=subject, recipients=[to], reply_to=c["BUSINESS_EMAIL"])
    msg.body = render_template("emails/ack.txt", **ctx)
    msg.html = render_template("emails/ack.html", **ctx)

    # embed the logo so it shows without needing the website to be online
    return _embed_apex_logo(msg)


def _notify_message(*, kind, ref, name, rows, message=None, phone=None, email=None, photo_count=0):
    """Beautiful alert to the business owner (HTML + plain text)."""
    c = current_app.config
    is_quote = kind == "quote"
    link = url_for("admin_dashboard", _external=True)
    received = datetime.now(ZoneInfo("America/Toronto")).strftime("%b %d, %Y · %I:%M %p").replace(" 0", " ")
    first = name.split()[0] if name else "customer"
    title = f"{'New quote request' if is_quote else 'New message'} from {name}"

    # plain-text version
    lines = [f"{title} (Ref #{ref})", f"Received: {received}", "-" * 40]
    lines += [f"{label}: {value}" for label, value in rows]
    if message:
        lines += ["", "Message:" if not is_quote else "Job details:", message]
    if photo_count:
        lines += ["", f"{photo_count} photo(s) attached, see the dashboard."]
    lines += ["", f"Open the dashboard: {link}"]

    msg = Message(
        subject=_one_line(f"{'New quote' if is_quote else 'New message'} #{ref}: {rows[0][1]} ({name})", 150),
        recipients=[c["MAIL_NOTIFY_TO"]],
        reply_to=email or None,
    )
    msg.body = "\n".join(lines)
    msg.html = render_template(
        "emails/notify.html",
        title=title, badge="Quote request" if is_quote else "Contact message",
        preheader=f"{name}: {rows[0][1]}",
        ref=ref, received=received, first_name=first,
        phone_tel=re.sub(r"[^\d+]", "", phone or ""), reply_email=email,
        rows=rows, photo_count=photo_count, link=link,
        message_label="Job details" if is_quote else "Message",
        # escape first, then keep line breaks, so customer text can't inject HTML
        message_html=Markup(escape(message or "").replace("\n", Markup("<br>"))) if message else None,
        business_name=c["BUSINESS_NAME"],
    )
    return _embed_apex_logo(msg)


# --------------------------------------------------------------------------- quote
def send_quote_emails(*, ref, name, phone, email, service, location, preferred_date, message, photo_count):
    try:
        msgs = []
        when = preferred_date.strftime("%B %d, %Y").replace(" 0", " ") if preferred_date else "Flexible"

        if email:
            rows = [("Service", service), ("Location", location), ("Preferred date", when)]
            if photo_count:
                rows.append(("Photos attached", str(photo_count)))
            if message:
                rows.append(("Your details", message[:300] + ("…" if len(message) > 300 else "")))
            msgs.append(_ack_message(
                to=email,
                subject="We received your quote request | Apex Service Group",
                heading="Your quote request is in",
                preheader="Thanks for reaching out. We'll get back to you with a clear price.",
                name=name.split()[0], rows=rows, ref=ref,
                steps=["We review your request (and photos, if you sent any).",
                       "We contact you by phone or email with a clear, upfront price.",
                       "You pick a time that suits you and we haul it away."],
            ))

        msgs.append(_notify_message(
            kind="quote", ref=ref, name=name, email=email, phone=phone,
            rows=[("Service", service), ("Phone", phone), ("Email", email or "Not provided"),
                  ("Location", location), ("Preferred date", when)],
            message=message, photo_count=photo_count,
        ))
        _dispatch(msgs)
    except Exception:
        current_app.logger.exception("Could not prepare quote emails")


# --------------------------------------------------------------------------- contact
def send_contact_emails(*, ref, name, email, phone, topic, method, message):
    try:
        rows = [("Topic", topic), ("Preferred contact", method),
                ("Your message", message[:300] + ("…" if len(message) > 300 else ""))]
        msgs = [
            _ack_message(
                to=email,
                subject="Thanks for contacting Apex Service Group",
                heading="We got your message",
                preheader="Thanks for getting in touch. We'll reply soon.",
                name=name.split()[0], rows=rows, ref=ref,
                steps=["Our team reads your message.",
                       f"We reply by {method.lower()}.",
                       "Need us sooner? Give us a call any time."],
            ),
            _notify_message(
                kind="contact", ref=ref, name=name, email=email, phone=phone,
                rows=[("Topic", topic), ("Email", email), ("Phone", phone or "Not provided"),
                      ("Prefers", method)],
                message=message,
            ),
        ]
        _dispatch(msgs)
    except Exception:
        current_app.logger.exception("Could not prepare contact emails")