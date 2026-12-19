# Module 5 — OOP Verification & Concurrency
- `t2 = t1` (handle alias) vs. `t2 = new t1` (shallow copy) vs. `t2 = t1.copy()` (deep copy).
- Put `virtual` on the **base** class method for runtime polymorphism; use `$cast(child, base)` for safe downcasting.
- `mailbox #(T) mb = new(depth)` (`0` = unbounded): blocking `put`/`get`, non-blocking `try_put`/`try_get`, non-destructive `peek`.
- `semaphore s = new(keys)`: `get(1)` / `put(1)` for mutual exclusion.
- `fork..join` (all), `join_any` (first + `disable fork` in wrapper), `join_none` (background — ALWAYS use `automatic int id = i;` in loops!).
