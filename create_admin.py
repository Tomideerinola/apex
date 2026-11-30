
from getpass import getpass

from port import create_app
from port.models import Admin,db


app = create_app()

with app.app_context():

    email = input("Admin email: ").strip().lower()
    password = getpass("Admin password: ")
    confirm_password = getpass("Confirm password: ")

    if not email or not password:
        print("Email and password are required.")

    elif password != confirm_password:
        print("Passwords do not match.")

    elif Admin.query.filter_by(email=email).first():
        print("An admin with this email already exists.")

    else:
        admin = Admin(email=email)
        admin.set_password(password)

        db.session.add(admin)
        db.session.commit()

        print("Admin account created successfully.")
