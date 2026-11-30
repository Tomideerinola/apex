from dotenv import load_dotenv
load_dotenv()


from flask import Flask
from flask_mail import Mail
from flask_wtf.csrf import CSRFProtect
from flask_migrate import Migrate
from flask import jsonify
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

csrf=CSRFProtect()
mail = Mail()
limiter = Limiter(key_func=get_remote_address, storage_uri="memory://")


def create_app():
    from port import config
    from port.models import db
    app=Flask(__name__,instance_relative_config=True)
    app.config.from_pyfile('config.py',silent=True)
    app.config.from_object(config.DevelopmentConfig)
    csrf.init_app(app)
    db.init_app(app)
    mail.init_app(app)
    limiter.init_app(app)
    Migrate(app,db)
    return app

app=create_app()

@app.errorhandler(429)
def too_many_requests(e):
    return jsonify(ok=False, error="Too many requests. Please wait a few minutes and try again."), 429

from port import route,admin_route
from port import models,form
