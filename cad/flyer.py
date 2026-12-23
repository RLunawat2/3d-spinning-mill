"""Flyer of the speed frame. Millimetres, +Z up, origin on the axis at the top of the arms.

A top-driven flyer: hub and neck above, two arms, a hollow leg that carries the
roving and a solid one for balance, and the presser arm at the foot of the hollow leg.
Sizes are chosen to suit a 400 mm lift and are marked assumed in the data.
"""
import build123d as bd
from cad import model

REACH = 86     # axis to leg
LEG = 430      # length of the legs


def arch(side):
    """Arm from the hub out and down into the leg, as one swept tube."""
    path = bd.Polyline((0, 0, 14), (side * 34, 0, 12)) + bd.Spline(
        (side * 34, 0, 12), (side * 70, 0, -2), (side * REACH, 0, -46), tangents=((side, 0, -0.1), (0, 0, -1)))
    path = bd.Wire(path.edges())
    return path


@model
def flyer():
    hub = bd.Cylinder(17, 34, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
    hub += bd.Pos(0, 0, 34) * bd.Cylinder(11, 62, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
    hub += bd.Pos(0, 0, 96) * bd.Cone(11, 14, 12, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
    hub -= bd.Pos(0, 0, -1) * bd.Cylinder(5.5, 112, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
    body = hub
    for side in (1, -1):
        wire = arch(side)
        section = bd.Plane(origin=wire @ 0, z_dir=wire % 0) * bd.Ellipse(9, 6)
        body += bd.sweep(section, path=wire)
        body += bd.Pos(side * REACH, 0, -46 - (LEG - 46) / 2) * bd.Cylinder(6.6 if side > 0 else 6, LEG - 46)
    # Slot along the hollow leg, where the roving can be threaded
    body -= bd.Pos(REACH + 5, 0, -240) * bd.Box(8, 2.6, 330)
    body.label = "body"
    body.color = "#c9d0d6"

    collar = bd.Pos(REACH, 0, -LEG + 16) * (bd.Cylinder(10, 16) - bd.Cylinder(6.7, 17))
    rod = bd.Pos(REACH - 5, 9, -LEG + 60) * bd.Cylinder(2.4, 92)
    presser = collar + rod
    presser.label = "collar"
    presser.color = "#8c97a1"
    return bd.Compound(label="flyer", children=[body, presser])


if __name__ == "__main__":
    flyer().export("public/models/flyer.glb")
