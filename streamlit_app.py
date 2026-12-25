"""Streamlit wrapper for Island Life Simulator.

The simulator itself is a single self-contained HTML/JavaScript file (index.html).
This app embeds that file full-screen, so there is nothing to port to Python and
index.html stays the single source of truth for the game.

Run locally:   streamlit run streamlit_app.py
Deploy:        share.streamlit.io -> main file path: streamlit_app.py
"""

from pathlib import Path

import streamlit as st

GAME_FILE = Path(__file__).parent / "index.html"

st.set_page_config(
    page_title="Island Life Simulator",
    page_icon="🏝️",
    layout="wide",
    initial_sidebar_state="collapsed",
)

# Make the game fill the browser window: remove Streamlit's header, footer and
# padding, and stretch the iframe to the full viewport height.
st.markdown(
    """
    <style>
      header[data-testid="stHeader"], footer, #MainMenu,
      div[data-testid="stToolbar"], div[data-testid="stDecoration"],
      section[data-testid="stSidebar"], div[data-testid="stSidebarCollapsedControl"]
        { display: none !important; }
      .stApp, .stApp > div { background: #0a3d55; }
      .block-container, div[data-testid="stMainBlockContainer"]
        { padding: 0 !important; max-width: 100% !important; }
      div[data-testid="stVerticalBlock"] { gap: 0 !important; }
      iframe { height: 100vh !important; width: 100% !important;
               border: 0 !important; display: block; }
    </style>
    """,
    unsafe_allow_html=True,
)

# Some browsers block localStorage inside an embedded frame. The game reads it
# once without a guard, so give it an in-memory fallback instead of crashing.
STORAGE_SHIM = """<script>
(function () {
  try { window.localStorage.getItem("x"); return; } catch (e) {}
  var m = {};
  var fake = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
    setItem: function (k, v) { m[k] = String(v); },
    removeItem: function (k) { delete m[k]; },
    clear: function () { m = {}; }
  };
  try { Object.defineProperty(window, "localStorage", { value: fake }); } catch (e) {}
})();
</script>"""


@st.cache_data(show_spinner=False)
def load_game() -> str:
    html = GAME_FILE.read_text(encoding="utf-8")
    return html.replace("<head>", "<head>" + STORAGE_SHIM, 1)


html = load_game()

# st.iframe exists in recent Streamlit; older versions use components.html.
if hasattr(st, "iframe"):
    st.iframe(html, height=900)
else:
    import streamlit.components.v1 as components

    components.html(html, height=900, scrolling=False)
