import { interactive } from 'dotted-world-map/interactive';

// Your own data for each pin, in the order the pins were added.
const people = [120, 85, 30, 45];

const map = document.querySelector('svg.offices');
const frame = map.parentElement;
const tip = document.createElement('div');
tip.className = 'tooltip';
tip.hidden = true;
frame.append(tip);
const picked = document.getElementById('picked');

interactive(map, {
  pins: people,
  onHover(target) {
    tip.hidden = !target;
    if (!target) return;
    tip.textContent =
      target.type === 'pin'
        ? `${target.label}: ${target.data} people`
        : target.country;
    // Above the pin, or above the middle of the country.
    const box = target.element.getBoundingClientRect();
    const origin = frame.getBoundingClientRect();
    tip.style.left = `${box.left + box.width / 2 - origin.left}px`;
    tip.style.top = `${box.top - origin.top}px`;
  },
  onClick(target) {
    picked.textContent = `You picked ${target.label ?? target.country}.`;
  },
});
