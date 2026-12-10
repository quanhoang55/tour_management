"""Print a password hash for an existing NGUOI_DUNG admin/operations account."""

import getpass

from app.api.auth import hash_password

if __name__ == "__main__":
    print(hash_password(getpass.getpass("Password: ")))
