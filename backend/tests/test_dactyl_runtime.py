"""Exercise the installed DeBERTa implementation without downloading weights."""
import unittest

from app.models.detector import _dactyl_classifier


class DactylRuntimeTest(unittest.TestCase):
    def test_import_and_forward_pass(self):
        import torch
        from transformers import DebertaV2Config

        original = getattr(torch.jit, "script", None)
        classifier = _dactyl_classifier(torch)
        self.assertIs(getattr(torch.jit, "script", None), original)
        config = DebertaV2Config(
            vocab_size=128, hidden_size=32, num_hidden_layers=1,
            intermediate_size=64, num_attention_heads=4, num_labels=1,
            relative_attention=True, position_buckets=16,
            pos_att_type=["p2c", "c2p"], share_att_key=True,
        )
        model = classifier(config).eval()
        with torch.inference_mode():
            output = model(input_ids=torch.tensor([[1, 4, 2], [1, 5, 2]]))
        self.assertEqual(tuple(output.logits.shape), (2, 1))
        self.assertTrue(torch.isfinite(output.logits).all().item())


if __name__ == "__main__":
    unittest.main()
