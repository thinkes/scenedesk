#!/bin/sh
# Rebuild this film from its sources and the cached voice and pictures: scenedesk build "$(dirname "$0")".
# SCENEDESK points at the scenedesk library (by default, the copy the skill keeps in the user's scenedesk folder).
exec node "${SCENEDESK:-$HOME/.scenedesk/lib}/cli/scenedesk.mjs" build "$(dirname "$0")" "$@"
