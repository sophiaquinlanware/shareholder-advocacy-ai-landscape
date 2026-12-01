"""Where the linked data's permanent addresses live (docs/plans/2026-11-30-w3id.md).

Until a w3id.org name is registered and its redirects are live, identifiers stay on GitHub Pages (the address of each
file). Once the w3id pull request is merged, set USE_W3ID = True and rebuild: every entity, relationship and vocabulary
term then gets a permanent w3id.org identifier that redirects to its file, and each file records where it lives.
"""

SITE = "https://sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape/"

# TODO(human): choose the permanent w3id.org name and whether it is live yet.
W3ID_NAME = None   # the folder name to claim at https://w3id.org/<name>/ ; lowercase, letters, digits and hyphens
USE_W3ID = False   # True only after the w3id.org pull request is merged and the redirects answer
