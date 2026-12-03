let DASH_PROVIDER = {
  name: "Ada's Braids & Weaves",
  category: "Beauty & Grooming",
  location: "Lekki Phase 1",
};

let DASH_SERVICES = [
  { id: "s1", name: "Box Braids (Medium)", duration: 240, price: 15000 },
  { id: "s2", name: "Silk Press", duration: 90, price: 10000 },
  { id: "s3", name: "Wig Install", duration: 60, price: 8000 },
];

const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const HOURS = ["9:00", "11:00", "13:00", "15:00", "17:00"];

let DASH_AVAILABILITY = {
  Monday: ["9:00", "11:00", "13:00"],
  Tuesday: ["9:00", "11:00", "13:00", "15:00"],
  Wednesday: [],
  Thursday: ["11:00", "13:00", "15:00"],
  Friday: ["9:00", "11:00", "13:00", "15:00", "17:00"],
  Saturday: ["9:00", "11:00"],
  Sunday: [],
};

// Demo bookings are dated from today, so the demo never looks out of date.
function demoBookingDate(daysFromToday) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return { day: `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]}`, dateKey };
}

let DASH_BOOKINGS = [
  { id: "b1", client: "Chiamaka O.", service: "Box Braids (Medium)", ...demoBookingDate(1), time: "9:00 AM", hour24: "9:00", status: "Confirmed", price: 15000 },
  { id: "b2", client: "Funke A.", service: "Silk Press", ...demoBookingDate(1), time: "1:00 PM", hour24: "13:00", status: "Confirmed", price: 10000 },
  { id: "b3", client: "Blessing E.", service: "Wig Install", ...demoBookingDate(2), time: "11:00 AM", hour24: "11:00", status: "Pending", price: 8000 },
  { id: "b4", client: "Ngozi T.", service: "Box Braids (Medium)", ...demoBookingDate(5), time: "9:00 AM", hour24: "9:00", status: "Confirmed", price: 15000 },
  { id: "b5", client: "Ifeoma K.", service: "Silk Press", ...demoBookingDate(6), time: "11:00 AM", hour24: "11:00", status: "Pending", price: 10000 },
];

// Provider plan: a flat ₦5,000 a month.
let DASH_SUBSCRIPTION = {
  active: false,
  monthlyFee: 5000,
  lastPaymentRef: null,
};
