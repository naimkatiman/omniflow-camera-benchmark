# Score visitor-flow alerts against independently reviewed footage

Give a floor supervisor and a reviewer a repeatable way to determine whether an alert matches a real blockage, and whether that blockage involves a queue.

- Use a local Label Studio project with separate queue and passage timelines. Identify each recording by its SHA-256, frame rate, frame count and development or held-out status.
- Export each accepted observation, candidate onset and recorded decision from the private supervisor session. Carry the source clip time through the video sender and benchmark replay. Keep video local and expire the export with its session.
- Compare one uninterrupted take against the independent annotation. Report false alerts, missed episodes and alert delay separately from supervisor response time.
- Test frame boundaries, missing observations, ambiguous labels, access roles and duplicate deliveries. Exercise the complete toolchain with labelled software-test media. Use a separate, previously unseen participant recording for field claims.
