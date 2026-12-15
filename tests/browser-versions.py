"""Version preference, one-time notice, migration and 2.333 browser acceptance."""
import json
from pathlib import Path
import sys
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173/ord-helper/"
ARTIFACTS = ROOT / "node_modules/.tmp/versions-browser"
ARTIFACTS.mkdir(parents=True, exist_ok=True)
LEGACY = (ROOT / "public/data/2.331.json").read_text(encoding="utf8")
LATEST = (ROOT / "public/data/2.333.json").read_text(encoding="utf8")

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True)
    errors = []

    def open_page(state, width=1440):
        context = browser.new_context(viewport={"width": width, "height": 1000}, accept_downloads=True)
        context.add_init_script("""const initial = %s;
          if (!localStorage.getItem('version_test_initialized')) {
            localStorage.setItem('version_test_initialized', 'true');
            for (const [key, value] of Object.entries(initial)) localStorage.setItem(key, value);
          }""" % json.dumps(state))
        page = context.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(URL)
        return context, page

    def version(page):
        return page.get_by_role("combobox", name="Game version", exact=True)

    def notice(page):
        return page.get_by_role("dialog", name="New game version available", exact=True)

    context, page = open_page({"ord_has_seen_help": "true"})
    expect(version(page)).to_have_value("2.333")
    expect(notice(page)).to_have_count(0)
    assert page.evaluate("localStorage.getItem('ord_version_mode')") == "auto"
    # An automatic user with the prior release cached follows the newest build.
    page.evaluate("localStorage.setItem('ord_version', '2.331')")
    page.reload()
    expect(version(page)).to_have_value("2.333")
    expect(notice(page)).to_have_count(0)
    # A selector change is manual and persists, with one notice on next startup.
    version(page).select_option("2.331")
    assert page.evaluate("localStorage.getItem('ord_version_mode')") == "manual"
    page.reload()
    expect(notice(page)).to_be_visible()
    notice(page).get_by_role("button", name="Keep current version", exact=True).click()
    expect(version(page)).to_have_value("2.331")
    page.reload()
    expect(notice(page)).to_have_count(0)
    context.close()

    # A retired version is no longer offered and migrates to 2.333.
    context, page = open_page({"ord_has_seen_help": "true", "ord_version": "2.330"})
    expect(version(page)).to_have_value("2.333")
    expect(notice(page)).to_have_count(0)
    assert version(page).locator("option").evaluate_all("options => options.map(option => option.value)") == ["2.333", "2.331"]
    context.close()

    state = {"ord_has_seen_help": "true", "ord_version": "2.331",
             "ord_inventory": json.dumps({"alternate_carrot": 2, "hidden_carrot": 1,
                 "rare_brook": 1, "rare_zeff": 1, "rare_aokiji": 1}),
             "ord_bans": json.dumps(["alternate_carrot", "hidden_carrot"])}
    context, page = open_page(state, width=390)
    expect(notice(page)).to_be_visible()
    expect(version(page)).to_have_value("2.331")
    expect(notice(page)).to_contain_text("2.333")
    expect(notice(page)).to_contain_text("2.331")
    assert page.evaluate("localStorage.getItem('ord_version_notice')") == "2.333"
    expect(notice(page).get_by_role("button", name="Keep current version", exact=True)).to_be_focused()
    page.keyboard.press("Shift+Tab")
    expect(notice(page).get_by_role("button", name="Use latest version", exact=True)).to_be_focused()
    assert notice(page).evaluate("d => d.scrollWidth <= d.clientWidth")
    page.screenshot(path=str(ARTIFACTS / "new-version-mobile.png"))
    notice(page).get_by_role("button", name="Use latest version", exact=True).click()
    expect(version(page)).to_have_value("2.333")
    expect(notice(page)).to_have_count(0)
    assert json.loads(page.evaluate("localStorage.getItem('ord_inventory')")) == {
        "hidden_carrot": 1, "rare_brook": 1, "rare_zeff": 1, "rare_aokiji": 1}
    assert json.loads(page.evaluate("localStorage.getItem('ord_bans')")) == ["hidden_carrot"]
    expect(page.locator("main [data-unit-id='legendary_gunko']")).to_be_visible()
    expect(page.locator("main [data-unit-id='special_goldenweek']")).to_be_visible()
    expect(page.locator("main [data-unit-id='alternate_carrot']")).to_have_count(0)
    page.reload()
    expect(version(page)).to_have_value("2.333")
    expect(notice(page)).to_have_count(0)
    context.close()

    # Escape keeps the saved choice, and the same release is not announced again.
    context, page = open_page(state)
    expect(notice(page)).to_be_visible()
    page.keyboard.press("Escape")
    expect(notice(page)).to_have_count(0)
    expect(version(page)).to_have_value("2.331")
    page.reload()
    expect(notice(page)).to_have_count(0)
    context.close()

    # First-use Help has priority; the new release is not marked seen behind it.
    context, page = open_page({"ord_version": "2.331"})
    help_modal = page.get_by_role("dialog", name="ORD Helper Features", exact=True)
    expect(help_modal).to_be_visible()
    expect(notice(page)).to_have_count(0)
    assert page.evaluate("localStorage.getItem('ord_version_notice')") is None
    help_modal.get_by_role("button", name="Close help", exact=True).click()
    expect(notice(page)).to_be_visible()
    page.reload()  # Showing the notice, even without dismissing it, counts once.
    expect(notice(page)).to_have_count(0)
    context.close()

    # Custom is a manual choice; import/export retains the complete new metadata.
    context, page = open_page({"ord_has_seen_help": "true", "ord_version": "Custom", "ord_custom_data": LEGACY})
    expect(version(page)).to_have_value("Custom")
    expect(notice(page)).to_be_visible()
    notice(page).get_by_role("button", name="Keep current version", exact=True).click()
    import_path = ARTIFACTS / "import-2.333.json"
    import_path.write_text(LATEST, encoding="utf8")
    page.locator("input[type=file]").set_input_files(import_path)
    expect(version(page)).to_have_value("Custom")
    expect(page.locator("main [data-unit-id='legendary_gunko']")).to_be_visible()
    assert page.evaluate("localStorage.getItem('ord_version_mode')") == "manual"
    with page.expect_download() as download:
        page.get_by_title("Export Game Version", exact=True).click()
    exported = ARTIFACTS / "exported-2.333.json"
    download.value.save_as(exported)
    assert json.loads(exported.read_text(encoding="utf8")) == json.loads(LATEST)
    page.reload()
    expect(version(page)).to_have_value("Custom")
    expect(notice(page)).to_have_count(0)
    context.close()
    browser.close()
    assert not errors, errors
    print("Version defaults, manual/legacy/Custom choices, notice deduplication, modal focus, migration and metadata round-trip passed.")
