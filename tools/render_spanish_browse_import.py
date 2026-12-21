"""Use the existing static projection helper without duplicating route logic."""
import importlib.util
def load_shared(root):
    spec=importlib.util.spec_from_file_location("shared",root/"tools/render-spanish-browse.py")
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module
