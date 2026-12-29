"""One heavy inference at a time on a local teacher computer."""
from threading import BoundedSemaphore
inference_slot = BoundedSemaphore(1)
