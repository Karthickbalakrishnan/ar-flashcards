/* OrganoFit — normalise any GLB to the size of an AR card.
   Models in this project ship at wildly different native sizes, so a fixed
   `scale` can't work. fit() measures the model in its own frame, scales it to
   fit the limits and re-centres it on the origin. */
window.OrganoFit = {
  /** Bounding box of `root`, in root's own local frame. Deliberately ignores every ancestor
   *  transform (MindAR drives the target's matrix, which can be degenerate before first tracking). */
  measure: function (root) {
    var box = new THREE.Box3();
    function walk(node, parentRel) {
      node.updateMatrix();
      var rel = parentRel.clone().multiply(node.matrix);
      if (node.isMesh && node.geometry) {
        if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
        box.union(node.geometry.boundingBox.clone().applyMatrix4(rel));
      }
      node.children.forEach(function (c) { walk(c, rel); });
    }
    root.children.forEach(function (c) { walk(c, new THREE.Matrix4()); });
    return box;
  },
  /** Scale + centre `root`; returns {scale, unit} where unit = largest fitted side. */
  fit: function (root, limits, multiplier) {
    root.position.set(0, 0, 0);
    root.scale.set(1, 1, 1);
    var box = this.measure(root);
    if (box.isEmpty()) return { scale: 1, unit: 1 };
    var size = box.getSize(new THREE.Vector3());
    var centre = box.getCenter(new THREE.Vector3());
    var s = Math.min(limits.w / size.x, limits.h / size.y, limits.d / size.z) * (multiplier || 1);
    root.scale.setScalar(s);
    root.position.copy(centre).multiplyScalar(-s);
    return { scale: s, unit: Math.max(size.x, size.y, size.z) * s };
  }
};
