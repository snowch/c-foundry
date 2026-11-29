# Controlled condition-wait checks

From the native Linux repository root:

```sh
python3 tools/check_coordination.py --compiler gcc
python3 tools/check_coordination.py --compiler clang
python3 tools/check_coordination.py --compiler gcc --sanitize
```

These checks compile the actual Chapter 36.2 queue implementation separately
from the test driver. The test-only condition-wait wrapper posts a semaphore
before calling the real POSIX wait. The test's subsequent operation has to
acquire the very same queue mutex, so the worker has entered the real waiting
path. No delays or assumed scheduler order are needed.

Test four cases: waiting consumer receives an offered item or sees close; waiting
producer gets space or sees close. After completion check exact FIFO contents,
closed rejection, output preservation and destruction only after the worker joins.
The original queue remains unchanged; the wrapper records wait entry only in
this test build. A timeout indicates the test did not complete, not proof of a
particular cause. Finite runs do not establish fairness.
