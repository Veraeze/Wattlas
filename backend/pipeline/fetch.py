"""Download the raw files that have a stable link: python -m pipeline.fetch

The OWID energy file and the Ember file are downloaded by hand from their websites
(see README). Files already present with the right checksum are skipped.
"""

import sys
import urllib.error
import urllib.request

from .config import RAW_DIR, RAW_FILES
from .raw import sha256_of


def main() -> int:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    for spec in RAW_FILES.values():
        target = RAW_DIR / spec.filename
        if spec.url is None:
            state = "present" if target.exists() else "MISSING"
            print(f"{spec.filename}: {state} (download by hand: {spec.how_to_get})")
            continue
        if target.exists() and sha256_of(target) == spec.sha256:
            print(f"{spec.filename}: already up to date")
            continue
        print(f"{spec.filename}: downloading")
        try:
            urllib.request.urlretrieve(spec.url, target)
        except urllib.error.URLError as exc:
            print(f"{spec.filename}: download failed ({exc.reason}). On a Mac with Python from "
                  "python.org, run 'Install Certificates.command' in the Python folder, then retry.",
                  file=sys.stderr)
            return 1
        if sha256_of(target) != spec.sha256:
            print(f"{spec.filename}: checksum does not match the pin", file=sys.stderr)
            return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
