"""
Legacy multi-persona onboarding/match demo flow.

Removed (HX-19): seeded demo users 101–105 and the scripted three/five-user
walkthrough are no longer part of the product. Use real registrations or
dev_openid login (when WECHAT_* is unset) instead.

Exit code 2 so CI/Makefile callers notice the script is intentionally retired.
"""

from __future__ import annotations

import sys


def main() -> int:
    print(
        "demo_three_users_flow.py retired: demo personas 101–105 were removed.\n"
        "See docs/purge-demo-users.md and docs/onboarding-demo.md.",
        file=sys.stderr,
    )
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
