# Adding stage previews

Work from the repository's current main branch on a topic branch such as ac1/stages. Add only public-ready previews in dist/stages/. Leave the venue models, homepage, and publishing workflow unchanged.

1. Put the stage's optimized lowercase-hyphenated GLB and matching WebP poster in dist/stages/. Use self-contained, standard glTF assets with no external paths or custom loaders. Use only original or redistribution-cleared work. The public repository exposes all committed files. Do not commit editable sources, client content, private links, or credentials.
2. Append an object to dist/stages/catalog.json, leaving entries from other contributors intact:

   {
     "id": "stage-demo-room",
     "title": "Demo Stage",
     "revision": "Preview 1",
     "file": "stages/demo-stage.glb",
     "poster": "stages/demo-stage.webp",
     "bytes": 123456
   }

   Set bytes to the real GLB file size. Keep previews below 25 MB, preferably below 10 MB. The ID must be unique. The viewer shows the Stages group automatically once a valid stage is registered.

3. Test the viewer from dist over HTTP and open the stage's ?venue=stage-demo-room deep link. Check an existing Fab venue still loads. Open a pull request against main; merging triggers Pages deployment.
