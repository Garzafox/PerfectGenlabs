#!/bin/sh
# Make a.html, b.html and c.html from dashboard.template.html. Run it after you change the template.
set -eu
cd "$(dirname "$0")"
for v in a:Sitio b:Apple c:Omnira; do
  id=${v%%:*}
  name=${v#*:}
  sed -e "s/{{V}}/$id/g" -e "s/{{NAME}}/$name/g" dashboard.template.html > "$id.html"
done
echo "Made a.html, b.html and c.html"
