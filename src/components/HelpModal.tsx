import React from "react";
import { createPortal } from "react-dom";
import styles from "./HelpModal.module.css";
import { Icon } from "./Icon";

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return createPortal(
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} role="dialog" aria-modal="true" aria-label="ORD Helper Features" onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h2>ORD Helper Features</h2>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close help">
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className={styles.content}>
          <section>
            <h3>Ability Filters</h3>
            <p>
              Use the funnel in Config to show or hide the entire filter panel.
              The panel is shown by default and remembers both visibility and
              expand/collapse choices after refresh.
              Match All or Any selected categories. Hiding or collapsing keeps filters
              active; show the panel and use Clear to show every unit.
            </p>
            <p>
              Filters use base abilities, including Swimming and HP/Mana skill activation.
              HP/Mana skill filters are separate from regeneration and HP-based damage.
              Compact ability panels show effect values
              and upgrade or form requirements beside recipe tooltips. On narrow screens,
              expand Abilities below the recipe. Longer descriptions are already open in
              tooltips; use More ability details to expand them in the recipe modal.
            </p>
          </section>
          <section>
            <h3>Unit Interaction</h3>
            <ul>
              <li>
                <strong>Left Click:</strong> Add 1 unit to inventory.
              </li>
              <li>
                <strong>Right Click:</strong> Build 1 unit (consumes materials
                from inventory).
              </li>
              <li>
                <strong>Ctrl + Left Click:</strong> Remove 1 unit from
                inventory.
              </li>
              <li>
                <strong>Ctrl + Right Click:</strong> Remove 1 unit and refund
                its recipe materials.
              </li>
              <li>
                <strong>Alt + Click:</strong> Open Recipe Tree Visualizer (shows
                full recipe hierarchy).
              </li>
              <li>
                <strong>Shift + Hover:</strong> Temporarily show recipe tooltip
                (if disabled).
              </li>
              <li>
                <strong><Icon name="recipe" /> Recipe Button:</strong> Open the interactive recipe
                modal for detailed navigation and history.
              </li>
            </ul>
          </section>

          <section>
            <h3><Icon name="keyboard" /> Keyboard Shortcuts</h3>
            <ul>
              <li>
                <strong>Customizable Shortcuts:</strong> Click Shortcuts in Config
                to configure custom shortcuts.
              </li>
              <li>
                <strong>Unit Shortcuts:</strong> Assign keys to quickly
                add/remove units. Press the key to add, Ctrl+Key to remove
              </li>
              <li>
                <strong>Global Shortcuts:</strong> T (tooltip), B (ban mode),
                W (wisp mode), S (show/hide Team Stats), F (show/hide filters),
                and R (reset inventory and bans, with confirmation). Press these
                keys without Ctrl, Alt, Shift, or Meta.
              </li>
              <li>
                <strong>Visual Indicators:</strong> Units with assigned
                shortcuts show the key in a dark overlay on their icon
              </li>
            </ul>
          </section>

          <section>
            <h3><Icon name="back" /> Undo &amp; Redo</h3>
            <p>
              Use the Undo and Redo buttons in Config, or press Ctrl+Z to undo
              and Ctrl+Shift+Z or Ctrl+Y to redo inventory and ban changes.
              Reset clears the history.
            </p>
          </section>

          <section>
            <h3>Status Colors</h3>
            <ul>
              <li>
                <span style={{ color: "#22c55e" }}>Green Border:</span> You have
                enough materials to build this unit.
              </li>
              <li>
                <span style={{ color: "#f97316" }}>Orange Border:</span> You can
                build this unit using Wisps.
              </li>
            </ul>
          </section>

          <section>
            <h3><Icon name="search" /> Recipe Explorer</h3>
            <ul>
              <li>
                <strong>Interactive Recipes:</strong> Click any unit icon inside
                a tooltip or modal to instantly view its recipe.
              </li>
              <li>
                <strong><Icon name="back" /> Navigation History:</strong> Use the back button in
                the recipe modal to return to previously viewed units.
              </li>
            </ul>
          </section>

          <section>
            <h3>Options</h3>
            <ul>
              <li>
                <strong><Icon name="ban" /> Ban Mode:</strong> Click units to ban them.
                Banned units won't be used in calculations.
              </li>
              <li>
                <strong><Icon name="sun" /> Theme:</strong> Toggle between Light and Dark
                mode.
              </li>
              <li>
                <strong>UI Size (XX%):</strong> Adjust the scale of the entire
                interface. <strong>Left Click:</strong> +1%,{" "}
                <strong>Right Click:</strong> -1%,{" "}
                <strong>Ctrl + Click:</strong> ±5% (Power Zoom).
              </li>
              <li>
                <strong><Icon name="tooltip" /> Tooltips:</strong> Toggle always-on tooltips vs
                Shift-to-show.
              </li>
              <li>
                <strong><Icon name="wisp" /> Wisp Mode:</strong> Toggle whether Common Wisps
                are used in calculations.
              </li>
            </ul>
          </section>

          <section>
            <h3><Icon name="collection" /> Sorting & Grouping</h3>
            <ul>
              <li>
                <strong><Icon name="groups" /> Subgroups:</strong> Toggle between
                viewing units in sub-categories (like Straw Hat, Navy, etc.) or
                as a single flat list.
              </li>
              <li>
                <strong><Icon name="sort" /> Sort Order:</strong> Toggle between Alphabetical
                sort and the Default game order.
              </li>
              <li>
                <strong><Icon name="recipe" /> Recipe Icons:</strong> Show or hide the tiny
                book icons used to manually open recipe modals.
              </li>
            </ul>
          </section>

          <section>
            <h3>Bonus Units and roles</h3>
            <p>
              Bonus Units contains units obtained in game, such as Betty, Morgan and Golden Week.
              Track their owned counts directly. Their buffs and debuffs contribute to Team Stats;
              Bonus units are excluded from both recommendation tabs.
            </p>
            <p>
              Story and Burgess badges show community labels. Config controls each badge separately;
              hiding badges keeps the Roles filters available. Conditional labels also match
              filters; check their tooltip or unit details for requirements. These labels do not affect
              damage classification, stat totals or recommendation ranking.
            </p>
          </section>
          <section>
            <h3>Data Management</h3>
            <ul>
              <li>
                <strong>Version:</strong> The latest version is selected automatically
                until you choose a version yourself. Your choice is remembered;
                a new release is announced once, with the option to switch.
                Inventory and bans for available units are kept when switching.
              </li>
              <li>
                <strong><Icon name="export" /> Export:</strong> Save your current game
                data/version to a JSON file.
              </li>
              <li>
                <strong><Icon name="import" /> Import:</strong> Load a custom game data JSON file.
              </li>
              <li>
                <strong><Icon name="reset" /> Reset:</strong> Clear all inventory and bans.
                This also clears undo/redo history.
              </li>
            </ul>
          </section>

          <div
            style={{
              marginTop: "20px",
              textAlign: "center",
              fontSize: "0.8rem",
              color: "var(--text-secondary)",
              borderTop: "1px solid var(--border-color)",
              paddingTop: "10px",
            }}
          >
            Created by{" "}
            <strong style={{ color: "var(--text-primary)" }}>Narvaneon</strong>
            <div style={{ marginTop: "8px" }}>
              <a
                href="https://ko-fi.com/narvaneon"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: "#29abe0",
                  textDecoration: "none",
                  fontWeight: "bold",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <Icon name="support" /> Support on Ko-fi
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
