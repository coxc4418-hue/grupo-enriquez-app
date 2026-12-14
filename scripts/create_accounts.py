import os
import json
import urllib.request
import urllib.error

API_KEY = "AIzaSyDlf9_dsXIj-_jPyD0GmtF2TF8hbTy4URw"

ACCOUNTS = [
    ("admin@grupoenriquez.pe", os.environ.get("ENRIQUEZ_ADMIN_PASS", "CHANGE_ME_ADMIN_PASS"), "Administrador General"),
    ("pesador01@grupoenriquez.pe", os.environ.get("ENRIQUEZ_PESADOR_PASS", "CHANGE_ME_PESADOR_PASS"), "Pesador 01"),
]

def create_user(email, password, display_name):
    url = f"https://identitytoolkit.googleapis.com/v1/accounts:signUp?key={API_KEY}"
    body = json.dumps({"email": email, "password": password, "returnSecureToken": True}).encode("utf-8")
    req = urllib.request.Request(url, data=body, method="POST", headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            id_token = data["idToken"]
            uid = data["localId"]
            # Update displayName
            u2 = f"https://identitytoolkit.googleapis.com/v1/accounts:update?key={API_KEY}"
            b2 = json.dumps({"idToken": id_token, "displayName": display_name}).encode("utf-8")
            urllib.request.urlopen(urllib.request.Request(u2, data=b2, method="POST", headers={"Content-Type": "application/json"}), timeout=15)
            print(f"CREATED OK -> {email} | uid={uid} | name={display_name}")
    except urllib.error.HTTPError as e:
        err = e.read().decode("utf-8", errors="replace")
        print(f"STATUS {e.code} for {email}: {err[:400]}")

if __name__ == "__main__":
    for em, pw, nm in ACCOUNTS:
        create_user(em, pw, nm)
