# Live mobile uplink field trial

Give a supervisor a real feed of aggregate zone counts from an edge detector, including a field test over a 5G handset or hotspot. Keep the existing staffing simulation separate.

- A private sender publishes ordered counts over HTTPS. A supervisor sees a possible obstruction only after sustained activity in both configured zones, and can confirm or dismiss it. A late or missing observation withdraws the current estimate.
- Provide two sources: RF-DETR on local camera/video frames and a handset replay of saved detector observations. Make the source and the operator-reported connection type visible. Report request round-trip time on the sender's clock.
- Send aggregate counts only. Give the sender and supervisor different credentials and expire session data after 30 minutes.
- Test the deployed data path with separate clients, the real recorded-video detector, delayed and repeated observations, role separation, human decisions, and mobile layouts. Verify an actual cellular bearer only if a suitable device is available.
