"""V2.0 Legacy Baseline — Command-line image processing and real-time local webcam mode."""
import argparse
import os
from pathlib import Path
import cv2
from sunglasses import STYLES, SunglassesTracker, apply_sunglasses


def _open_camera(index):
    if os.name == 'nt':
        cap = cv2.VideoCapture(index, cv2.CAP_DSHOW)
        if cap.isOpened():
            return cap
        cap.release()
    return cv2.VideoCapture(index)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    source = p.add_mutually_exclusive_group(required=True)
    source.add_argument('--image', type=Path)
    source.add_argument('--webcam', action='store_true')
    p.add_argument('--output', type=Path, default=Path('output.png'))
    p.add_argument('--style', choices=STYLES, default='Classic')
    p.add_argument('--size', type=float, default=1.0)
    p.add_argument('--opacity', type=float, default=0.95)
    p.add_argument('--camera', type=int, default=0)
    args = p.parse_args()
    if not 0.5 <= args.size <= 1.5 or not 0 <= args.opacity <= 1:
        p.error('--size must be 0.5–1.5; --opacity must be 0–1')
    if args.image:
        image = cv2.imread(str(args.image))
        if image is None:
            p.error(f'Cannot read image: {args.image}')
        result, info = apply_sunglasses(image, args.style, args.size, args.opacity)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        if not cv2.imwrite(str(args.output), result):
            p.error(f'Cannot write output: {args.output}')
        print(f'Saved {args.output} | {info}')
        return
    cap = _open_camera(args.camera)
    if not cap.isOpened():
        cap.release()
        p.error('Could not open webcam. Check permissions or --camera index.')
    style_index = STYLES.index(args.style)
    show_guides = False
    tracker = SunglassesTracker(smoothing=0.45, hold_frames=4, detect_width=480)
    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                print('Camera frame unavailable.')
                break
            frame = cv2.flip(frame, 1)
            result, info = tracker.process(
                frame, STYLES[style_index], args.size, args.opacity, show_guides=show_guides
            )
            display = result.copy()
            cv2.putText(
                display,
                f'{STYLES[style_index]} | Faces: {info["faces"]} | 1-4 style | G guides | S save | Q quit',
                (10, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA,
            )
            cv2.imshow('Sturdy Octo Disco - Live', display)
            key = cv2.waitKey(1) & 0xFF
            if key in (ord('q'), 27):
                break
            if ord('1') <= key <= ord('4'):
                style_index = key - ord('1')
            if key == ord('g'):
                show_guides = not show_guides
            if key == ord('s'):
                args.output.parent.mkdir(parents=True, exist_ok=True)
                if cv2.imwrite(str(args.output), result):
                    print(f'Saved {args.output}')
                else:
                    print('Could not save snapshot.')
    finally:
        cap.release()
        cv2.destroyAllWindows()


if __name__ == '__main__':
    main()
