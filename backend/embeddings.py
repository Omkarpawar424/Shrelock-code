"""
embeddings.py

This program converts pieces of text (like code descriptions) into
"embeddings" -- lists of numbers that represent MEANING, not just words.

Two pieces of text that mean similar things will have similar-looking
number lists, even if they don't share any of the same words.

We use a free, pre-trained model from the "sentence-transformers"
library to do this conversion for us.
"""

from sentence_transformers import SentenceTransformer

# This downloads a small, free AI model (only once) that knows how
# to convert text into meaningful embeddings. After the first run,
# it's saved on your laptop and loads instantly next time.
print("Loading the embedding model... (only slow the very first time)")
model = SentenceTransformer("all-MiniLM-L6-v2")
print("Model loaded!\n")


def get_embedding(text):
    """Converts a single piece of text into its embedding (a list of numbers)."""
    return model.encode(text)


def compare_similarity(text1, text2):
    """
    Compares how SIMILAR in meaning two pieces of text are.
    Returns a score between -1 and 1 (closer to 1 = very similar meaning).
    """
    embedding1 = get_embedding(text1)
    embedding2 = get_embedding(text2)

    # This is a standard way to compare two embeddings: cosine similarity
    from numpy import dot
    from numpy.linalg import norm
    similarity = dot(embedding1, embedding2) / (norm(embedding1) * norm(embedding2))
    return similarity


if __name__ == "__main__":
    # Let's prove the concept with a real example related to our project

    question = "where do we check if a password is correct"
    code_description_1 = "Checks if the email and password match a real user."
    code_description_2 = "Fetches a user record by their email address."
    unrelated_text = "The weather today is sunny with a light breeze."

    print(f"Question: \"{question}\"\n")

    score1 = compare_similarity(question, code_description_1)
    print(f"Similarity to check_login(): {score1:.3f}")

    score2 = compare_similarity(question, code_description_2)
    print(f"Similarity to get_user_by_email(): {score2:.3f}")

    score3 = compare_similarity(question, unrelated_text)
    print(f"Similarity to unrelated weather text: {score3:.3f}")