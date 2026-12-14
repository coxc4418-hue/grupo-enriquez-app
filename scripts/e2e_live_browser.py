import os
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
import time


def test_login(url, user, pwd, expected_text, label):
    opts = Options()
    opts.add_argument("--headless=new")
    opts.add_argument("--window-size=1440,900")
    opts.add_argument("--disable-gpu")
    opts.set_capability("goog:loggingPrefs", {"browser": "ALL"})
    driver = webdriver.Chrome(options=opts)
    try:
        driver.get(url)
        wait = WebDriverWait(driver, 25)
        u_input = wait.until(
            EC.presence_of_element_located((By.CSS_SELECTOR, 'input[autocomplete="username"]'))
        )
        p_input = driver.find_element(By.CSS_SELECTOR, 'input[autocomplete="current-password"]')
        btn = driver.find_element(By.CSS_SELECTOR, 'button[type="submit"]')
        u_input.send_keys(user)
        p_input.send_keys(pwd)
        btn.click()

        wait.until(
            lambda d: expected_text.lower()
            in d.execute_script("return document.body.innerText").lower()
        )
        time.sleep(3)
        body = driver.execute_script("return document.body.innerText")
        assert "cartuja" not in body.lower(), f"Found Cartuja in {label}"
        severe = [l for l in driver.get_log("browser") if l["level"] == "SEVERE"]
        print(f'[OK] {label} | login={user} | matched="{expected_text}" | severe_errors={len(severe)}')
        for l in severe:
            print("   SEVERE:", l["message"][:250])
        assert len(severe) == 0, f"Console errors in {label}: {severe}"
    finally:
        driver.quit()


if __name__ == "__main__":
    test_login(
        "https://app-grupo-enriquez.web.app/admin",
        "admin",
        os.environ.get("ENRIQUEZ_ADMIN_PASS", "CHANGE_ME_ADMIN_PASS"),
        "Programar Planta",
        "Admin Panel E2E (Auth + Firestore)",
    )
    test_login(
        "https://app-grupo-enriquez.web.app/",
        "pesador01",
        os.environ.get("ENRIQUEZ_PESADOR_PASS", "CHANGE_ME_PESADOR_PASS"),
        "Resumen",
        "Pesador Terminal E2E (Auth + Firestore)",
    )
    print("LIVE_AUTH_FIRESTORE_E2E_100_OK")
