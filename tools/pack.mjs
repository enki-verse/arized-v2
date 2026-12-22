// Compress a GLB for the web (quantised, meshopt), optionally splitting off named meshes:
//   node pack.mjs in.glb out.glb [regex of mesh names to keep]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { prune, dedup, quantize, reorder, meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const [,, src, dst, keep] = process.argv;
const doc = await io.read(src);
if (keep) for (const n of doc.getRoot().listNodes()) if (!new RegExp(keep).test(n.getName())) n.dispose();
await doc.transform(prune({ keepAttributes: true }), dedup(), meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 14, quantizeColor: 8 }));
await io.write(dst, doc);
