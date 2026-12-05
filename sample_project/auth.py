"""Handles user authentication."""

import hashlib
from database import get_user_by_email


def hash_password(password):
    """Converts a plain password into a secure hash."""
    return hashlib.sha256(password.encode()).hexdigest()


def check_login(email, password):
    """Checks if the email and password match a real user."""
    user = get_user_by_email(email)
    if user is None:
        return False
    hashed = hash_password(password)
    return user["password_hash"] == hashed


class SessionManager:
    """Keeps track of who is currently logged in."""

    def __init__(self):
        self.active_sessions = {}

    def create_session(self, email):
        token = hash_password(email + "secret")
        self.active_sessions[token] = email
        return token

    def is_logged_in(self, token):
        return token in self.active_sessions