"""Fake in-memory database for demo purposes."""

USERS = {
    "test@example.com": {"password_hash": "abc123", "name": "Test User"},
}


def get_user_by_email(email):
    """Fetches a user record by their email address."""
    return USERS.get(email)


def add_user(email, password_hash, name):
    """Adds a new user to the database."""
    USERS[email] = {"password_hash": password_hash, "name": name}