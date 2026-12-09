const cart = () => JSON.parse(localStorage.getItem("cart") || "[]");
const count = () => { document.getElementById("cart-link").textContent = `Cart (${cart().length})`; };
count();

for (const button of document.querySelectorAll("button[data-tea]")) {
  button.addEventListener("click", () => {
    const size = document.getElementById(button.dataset.size).value;
    localStorage.setItem("cart", JSON.stringify([...cart(), `${button.dataset.tea}, ${size}`]));
    document.getElementById("added").textContent = `${button.dataset.tea} (${size}) is in your cart.`;
    // Seeded bug for the demo: the header still says "Cart (0)" until the page is reloaded (count() is not called).
  });
}

const subscribe = document.getElementById("subscribe");
if (subscribe) subscribe.addEventListener("click", () => { subscribe.textContent = "Subscribed"; });

const items = document.getElementById("items");
if (items) {
  for (const item of cart()) {
    const li = document.createElement("li");
    li.textContent = item;
    items.append(li);
  }
  document.getElementById("empty").hidden = cart().length > 0;
  document.getElementById("order").hidden = cart().length === 0;
  document.getElementById("order").addEventListener("submit", (event) => {
    event.preventDefault();
    localStorage.removeItem("cart");
    document.getElementById("order").hidden = true;
    document.getElementById("items").replaceChildren();
    document.getElementById("thanks").hidden = false;
    count();
  });
}
