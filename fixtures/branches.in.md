Release rules

If the tests pass, we ship on Friday, unless a customer objects before noon, otherwise, if only the docs are broken, we ship anyway, because nobody reads them at night, but if the payment module fails, we stop the release, call the team, and wait until it is fixed.

If the change is small, the author merges it alone, but if it touches payments, two people review it (one of them from the payments team), and nobody merges it after 16:00, otherwise the usual rules apply.
