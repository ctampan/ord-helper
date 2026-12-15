"""Bonus ownership and optional community badges/filters on a production build."""
import json
from pathlib import Path
import re
import sys
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:4173/ord-helper/'
ARTIFACTS = ROOT / 'node_modules/.tmp/bonus-community-browser'
ARTIFACTS.mkdir(parents=True, exist_ok=True)
DATA = json.loads((ROOT / 'public/data/2.333.json').read_text(encoding='utf8'))
BONUS_IDS = {u['id'] for u in DATA['units'] if u['rarity'] == 'Bonus Units'}


def matches(unit, role):
    return any(r['role'] == role for r in unit.get('communityRoles', []))


with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', headless=True)
    context = browser.new_context(viewport={'width': 1440, 'height': 1000}, accept_downloads=True)
    context.add_init_script("""if (!localStorage.getItem('bonus_test_initialized')) {
      localStorage.setItem('bonus_test_initialized', 'true');
      localStorage.setItem('ord_has_seen_help', 'true');
      localStorage.setItem('ord_inventory', JSON.stringify({utility_betty:1,utility_blugori:1,utility_foxy:1,utility_pell:1}));
    }""")
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(URL)
    rows = page.locator('main [data-unit-id]')
    config = page.get_by_role('region', name='Configuration', exact=True)
    filters = page.get_by_role('region', name='Unit ability filters', exact=True)
    community = filters.get_by_role('group', name='Roles', exact=True)
    story = community.get_by_role('checkbox', name=re.compile('^Story'))
    burgess = community.get_by_role('checkbox', name=re.compile('^Burgess'))
    story_toggle = config.get_by_role('button', name='Toggle Story badges', exact=True)
    burgess_toggle = config.get_by_role('button', name='Toggle Burgess badges', exact=True)
    expect(page.get_by_role('combobox', name='Game version', exact=True)).to_have_value('2.333')
    expect(rows).to_have_count(287)
    expect(page.locator('main [data-rarity="Bonus Units"] [data-unit-id]')).to_have_count(10)
    expect(page.locator('main [data-rarity="Special"] [data-unit-id="special_goldenweek"]')).to_have_count(0)
    for toggle in [story_toggle, burgess_toggle]:
        expect(toggle).to_have_attribute('aria-pressed', 'true')
    for role in ['story', 'burgess']:
        expect(page.locator(f'main [data-community-role="{role}"]')).to_have_count(sum(matches(u, role) for u in DATA['units']))
    conditional = page.locator('main [data-unit-id="hidden_shiryu"] [data-community-role="burgess"]')
    assert conditional.get_attribute('title') == 'Burgess'
    assert conditional.get_attribute('aria-label') == 'Burgess'
    marco = page.locator('main [data-unit-id="limited_marco"] [data-community-role="burgess"]')
    expect(marco).to_have_attribute('title', 'Burgess — Phoenix form')
    rayleigh = page.locator('main [data-unit-id="immortal_rayleigh"] [data-community-role="burgess"]')
    expect(rayleigh).to_have_attribute('title', 'Burgess')
    for role in ['story', 'burgess']:
        for title in page.locator(f'main [data-community-role="{role}"]').evaluate_all('badges => badges.map(b => b.title)'):
            assert 'community role' not in title and 'requirement unspecified' not in title and '4-point' not in title

    # Owning a bonus unit contributes real support; right-click never creates it.
    panel = page.get_by_role('region', name='Team Stats', exact=True)
    expect(panel.locator('[data-team-category="life"]')).to_contain_text('1.25')
    expect(panel.locator('[data-team-category="regen"]')).to_contain_text('1.25')
    betty = page.locator('main [data-unit-id="utility_betty"]')
    saved = page.evaluate("localStorage.getItem('ord_inventory')")
    betty.locator('img').first.click(button='right')
    expect(betty.locator('input')).to_have_value('1')
    assert page.evaluate("localStorage.getItem('ord_inventory')") == saved
    betty.locator('img').first.click(button='right', modifiers=['Control'])
    expect(betty.locator('input')).to_have_value('0')
    after = json.loads(page.evaluate("localStorage.getItem('ord_inventory')"))
    assert {k:v for k,v in after.items() if k != 'utility_betty'} == {k:v for k,v in json.loads(saved).items() if k != 'utility_betty'}
    betty.locator('input').fill('1')
    betty.get_by_role('button', name='View recipe for Betty (Bonus Units)', exact=True).click()
    recipe = page.get_by_role('dialog', name='Recipe details', exact=True)
    expect(recipe).to_contain_text('Obtained in game')
    expect(recipe).to_contain_text('90 HP')
    recipe.get_by_role('button', name='Close recipe', exact=True).click()

    # Hiding either badge changes appearance only, including on reload.
    burgess.check()
    expected_burgess = sum(matches(u, 'burgess') for u in DATA['units'])
    expect(rows).to_have_count(expected_burgess)
    expect(page.locator('main [data-unit-id="hidden_shiryu"]')).to_be_visible()
    burgess_toggle.click()
    expect(page.locator('main [data-community-role="burgess"]')).to_have_count(0)
    expect(rows).to_have_count(expected_burgess)
    expect(burgess).to_be_checked()
    story_toggle.click()
    page.reload()
    expect(rows).to_have_count(expected_burgess)
    expect(story_toggle).to_have_attribute('aria-pressed', 'false')
    expect(burgess_toggle).to_have_attribute('aria-pressed', 'false')
    expect(burgess).to_be_checked()
    expect(page.locator('main [data-community-role]')).to_have_count(0)

    stun = filters.get_by_role('checkbox', name=re.compile('^Single-target stun'))
    stun.check()
    has_stun = lambda u: any(c['category']=='sstun' and not c.get('condition') for c in u.get('capabilities', []))
    expect(rows).to_have_count(sum(matches(u, 'burgess') and has_stun(u) for u in DATA['units']))
    filters.get_by_role('combobox').select_option('any')
    expect(rows).to_have_count(sum(matches(u, 'burgess') or has_stun(u) for u in DATA['units']))
    filters.get_by_role('button', name='Clear', exact=True).click()
    story.check()
    expect(rows).to_have_count(sum(matches(u, 'story') for u in DATA['units']))
    filters.get_by_role('button', name='Clear', exact=True).click()
    story_toggle.click()
    burgess_toggle.click()
    expect(rows).to_have_count(287)
    story_toggle.focus()
    story_toggle.press('Space')
    expect(story_toggle).to_have_attribute('aria-pressed', 'false')
    story_toggle.press('Enter')
    expect(story_toggle).to_have_attribute('aria-pressed', 'true')

    # Neither tab suggests acquiring a randomly granted bonus unit.
    panel.get_by_role('button', name='Team Stats', exact=True).click()
    for tab in ['Complete team', 'Easy to craft']:
        panel.get_by_role('tab', name=tab, exact=True).click()
        candidate_ids = panel.locator('[data-recommendation-id]').evaluate_all('cards => cards.map(c => c.dataset.recommendationId)')
        assert not BONUS_IDS.intersection(candidate_ids)

    # Bad Custom metadata is rejected while valid role metadata round-trips.
    invalid = json.loads(json.dumps(DATA))
    invalid['units'][0]['communityRoles'] = [{'role':'unknown'}]
    invalid_path = ARTIFACTS / 'invalid-roles.json'
    invalid_path.write_text(json.dumps(invalid), encoding='utf8')
    page.locator('input[type=file]').set_input_files(invalid_path)
    expect(page.get_by_text('Failed to import data', exact=True)).to_be_visible()
    expect(page.get_by_role('combobox', name='Game version', exact=True)).to_have_value('2.333')
    with page.expect_download() as download:
        config.get_by_title('Export Game Version', exact=True).click()
    exported = ARTIFACTS / 'exported-bonus-roles.json'
    download.value.save_as(exported)
    assert json.loads(exported.read_text(encoding='utf8')) == DATA
    page.locator('input[type=file]').set_input_files(exported)
    expect(page.get_by_role('combobox', name='Game version', exact=True)).to_have_value('Custom')
    expect(page.locator('main [data-rarity="Bonus Units"] [data-unit-id]')).to_have_count(10)

    for width in [1440, 390]:
        page.set_viewport_size({'width':width, 'height':1000})
        for theme in ['dark','light']:
            page.evaluate("theme => document.documentElement.setAttribute('data-theme',theme)", theme)
            page.wait_for_timeout(250)
            colors = []
            for role in ['story', 'burgess']:
                badge = page.locator(f'main [data-community-role="{role}"]').first
                badge.scroll_into_view_if_needed()
                expected_background = page.evaluate('''() => {
                  const probe = document.createElement('span'); probe.style.backgroundColor = 'var(--bg-card)';
                  document.body.append(probe); const value = getComputedStyle(probe).backgroundColor; probe.remove(); return value;
                }''')
                expect(badge.locator('xpath=ancestor::*[@data-unit-id]')).to_have_css('background-color', expected_background)
                metrics = badge.evaluate('''b => {
                  const color = getComputedStyle(b).color;
                  const background = getComputedStyle(b.closest('[data-unit-id]')).backgroundColor;
                  const luminance = value => {
                    const rgb = value.match(/[\\d.]+/g).slice(0, 3).map(Number).map(v => v / 255);
                    return rgb.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
                      .reduce((sum, value, i) => sum + value * [.2126, .7152, .0722][i], 0);
                  };
                  const foregroundL = luminance(color), backgroundL = luminance(background);
                  return { color, background, contrast: (Math.max(foregroundL, backgroundL) + .05) / (Math.min(foregroundL, backgroundL) + .05) };
                }''')
                assert metrics['contrast'] >= 3, metrics
                colors.append(metrics['color'])
            assert colors[0] != colors[1]
            # Badge glyphs fit the same row and remain inspectable at narrow widths.
            for badge in page.locator('main [data-community-role]').all()[:6]:
                assert badge.evaluate('b => b.getBoundingClientRect().height <= b.closest("[data-unit-id]").getBoundingClientRect().height')
            config.screenshot(path=str(ARTIFACTS / f'config-{theme}-{width}.png'))
            page.locator('main [data-unit-id="hidden_shiryu"]').screenshot(path=str(ARTIFACTS / f'roles-{theme}-{width}.png'))
    context.close()
    browser.close()
    assert not errors, errors
    print('Bonus categories/ownership/stats, recommendation exclusion, badge defaults/persistence, conditional mixed filters, Custom validation, keyboard and responsive themes passed.')
