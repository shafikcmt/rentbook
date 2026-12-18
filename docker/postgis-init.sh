#!/bin/sh
# Replaces the postgis image's default init script, which installs postgis,
# topology, tiger geocoder and fuzzystrmatch on its own. Prisma migrations
# create the `postgis` extension themselves, and anything else would show up
# as migration drift, so this script intentionally does nothing.
exit 0
