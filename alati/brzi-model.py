# Slaze brzu inacicu LaBSE-a (8 bita) iz vec preuzetog modela, na ovom racunalu. Sluzi samo kao sito (docs/30).
# pip install onnx onnxruntime; python3 alati/brzi-model.py [mapa modela]
import os, sys
from onnx import load
from onnxruntime.quantization import QuantType, quantize_dynamic

mapa = os.path.join(sys.argv[1] if len(sys.argv) > 1 else "model", "sentence-transformers/LaBSE/onnx")
puni, brzi = os.path.join(mapa, "model.onnx"), os.path.join(mapa, "model_quantized.onnx")
# U izlaznom sloju prvih devet razina jedna vrijednost strsi i stotinjak puta. Zajednicka skala tada unisti ostale.
strse = {f"/encoder/layer.{i}/output/dense/MatMul" for i in range(9)}
imena = {n.name for n in load(puni).graph.node}
if not strse <= imena:
    sys.exit("model nema ocekivane slojeve")
quantize_dynamic(puni, brzi + ".dio", per_channel=True, weight_type=QuantType.QInt8, op_types_to_quantize=["MatMul"],
                 nodes_to_exclude=sorted(strse), extra_options={"MatMulConstBOnly": True})
os.replace(brzi + ".dio", brzi)
print("gotovo:", brzi)
