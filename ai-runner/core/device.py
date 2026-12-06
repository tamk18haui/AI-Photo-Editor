"""Select a local CPU or CUDA device without requiring CUDA to be installed."""

def select_device() -> str:
    """Function: Return cuda if available, else cpu for all model adapters."""
    from core.hybrid_runtime import native_device, configure
    configure()
    return native_device()
