Checkout intervention analysis

Open “Explore checkout interventions” on the store landing screen. The web build serves the recorded experiment in public/analysis. Changing demand or available resources selects among the precomputed alternatives. The interactive store simulation continues to use its own engine.

Reproduce from the OmniFlow directory using Python 3.12. The commands below use PowerShell and uv. Keep the analysis environment outside the product checkout.

```powershell
uv venv --python 3.12 ../omniflow-analysis-env
uv pip install --python ../omniflow-analysis-env/Scripts/python.exe --torch-backend cpu -r scripts/retail_analysis/requirements.txt
../omniflow-analysis-env/Scripts/python.exe -B scripts/retail_analysis/build.py
../omniflow-analysis-env/Scripts/python.exe -B scripts/retail_analysis/test_analysis.py
```

Camera inputs

The source sequence is EnterExitCrossingPaths1cor from the EC Funded CAVIAR project, IST 2001 37540. The publisher designates it Creative Commons BY-SA. The derived caviar-anchors.json.gz is provided under the same terms. It contains per-frame bottom-centre coordinates from the individual XML annotations and the model’s tracked person detections. The web result exposes aggregate measurements. [Publisher and terms](https://groups.inf.ed.ac.uk/vision/DATASETS/CAVIAR/CAVIARDATA1/)

To rerun inference, place the original [video](https://groups.inf.ed.ac.uk/vision/DATASETS/CAVIAR/CAVIARDATA2/EnterExitCrossingPaths1cor/EnterExitCrossingPaths1cor.mpg) and [annotations](https://groups.inf.ed.ac.uk/vision/DATASETS/CAVIAR/CAVIARDATA2/EnterExitCrossingPaths1cor/ceecp1gt.xml) in one directory. Run the command below before rebuilding. The refresh checks both input hashes and uses the stock RF-DETR Nano COCO checkpoint. The verified checkpoint MD5 is fb6504cce7fbdc783f7a46991f07639f.

```powershell
../omniflow-analysis-env/Scripts/python.exe -B scripts/retail_analysis/camera.py --refresh <input-directory>
```

RF-DETR supplies person detections. Roboflow ByteTrack assigns confirmed tracks. Supervision extracts bottom-centre anchors. Shapely checks which image-space polygon covers each anchor. A side change by one ID in consecutive frames counts as one crossing. The shared edge belongs to the right zone. One directional crossing supplies the arrival proxy. CAVIAR annotates moving people and the same tracker ID covered two different annotated people at the line. This clip cannot establish general counting or identity accuracy. [Annotation scope](https://homepages.inf.ed.ac.uk/rbf/CAVIAR/gt.htm)

Queue and pedestrian models

SimPy gives each alternative the same 15-minute arrival trace and service draws. Each cohort drains completely. The peak multiplier, checkout conversion and service times are assumptions. Rerouting provides eight extra marked waiting places away from the aisle and preserves the cashier count.

JuPedSim runs a separate 45-second experiment for 24 passers in a hypothetical 20 m by 4 m corridor. The mean queue overflow from SimPy occupies 0.5 m² per person along a 4 m frontage, capped to leave a 1 m passage. The resulting stationary footprint approximates a varying queue. PedPy measures density in the remaining area at the bottleneck, and walking speed from the pedestrian trajectories there. Density uses the whole observation window, including empty frames. Speed uses samples with pedestrians present. No physical distances are inferred from camera pixels.

Recommendation rule

The illustrative targets are a 95th-percentile wait at or below 120 seconds and mean walking speed at or above 90% of the unobstructed reference. Among available actions that meet both, prefer the current operation, then a reroute, then an extra cashier. If every available action misses a target, minimise the larger proportional miss. Break ties by lower aisle spill, then lower resource use. One paired seeded workload is shown per demand level. These values describe a scenario, not a measured store intervention.
