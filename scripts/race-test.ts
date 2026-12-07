const baseUrl = process.env.API_URL ?? "http://localhost:3000";
export {};
const seatNumber = Number(process.env.SEAT_NUMBER ?? 1);
const requests = Array.from({ length: 50 }, () =>
  fetch(`${baseUrl}/api/holds`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ seatNumber, name: `race-${Date.now()}` }),
  }),
);
const responses = await Promise.all(requests);
const succeeded = responses.filter(
  (response) => response.status === 201,
).length;
console.log(`Seat ${seatNumber}: ${succeeded}/50 hold requests succeeded`);
if (succeeded !== 1) process.exit(1);
