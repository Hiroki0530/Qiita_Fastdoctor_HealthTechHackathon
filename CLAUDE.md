This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

# Repository Overview

This workspace contains the **mmpose** repository, a library for pose estimation. It also includes **VGGT** (Visual Geometry Grounded Transformer), a feed-forward neural network for 3D scene understanding. This project predicts camera parameters, depth maps, point maps, and 3D point tracks from one or multiple views within seconds.

---

# Common Project Rules

* **[MANDATORY]** Use English for thinking, and use Japanese for communication and output.
* Proceed with development by referencing requirements.md and tasklist.md.
* When working on a specific product, ensure you are operating within the correct repository directory.
* Each repository may have its own build commands, testing procedures, and architectural patterns.
* Cross-repository dependencies and integrations may exist for this **RTMPose\_AlternatingAttention** product.
* Always think carefully (**ultrathink**) before you act.
* At the end of each task, always check for any remaining TODOs and ensure all tasks are completed.
* Prioritize simple solutions over complex ones.

## Coding Conventions
* Use Japanese for comments.
* Coding should be done in accordance with the technical book "**The Art of Readable Code**."
* Variable, function, class, and object names must also adhere to "Readable Code" and be named meaningfully.
* Do not implement code or features that might be used in the future.
* Duplicate code must be refactored into functions or modules.
* Comments should explain the WHY.
* If there are other ways to do something, explain why you chose this particular way. (Think of it as a director's commentary).

## File Creation/Editing Rules

* Do not create files outside of the project folder.
* Do not edit files located outside of the project folder.