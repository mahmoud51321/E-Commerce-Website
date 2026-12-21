/* =========================================================
   E-Commerce storefront
   - category filters that hide the products they do not match
   - a cart (add, remove, change quantity) saved in localStorage
   - a checkout step that collects delivery details (no payment)
   ========================================================= */

(function () {
  "use strict";

  var CART_KEY = "ecom-cart-v1";
  var MAX_QTY = 99;

  /* -------------------------------------------------------
     Products are read from the data-* attributes in the HTML,
     so index.html stays the single source of truth.
     ------------------------------------------------------- */
  var productCards = Array.prototype.slice.call(
    document.querySelectorAll(".product-card")
  );

  var products = productCards.map(function (card) {
    return {
      id: card.dataset.id,
      name: card.dataset.name,
      price: Number(card.dataset.price),
      category: card.dataset.category,
      image: card.querySelector("img").getAttribute("src")
    };
  });

  function findProduct(id) {
    for (var i = 0; i < products.length; i++) {
      if (products[i].id === id) return products[i];
    }
    return null;
  }

  function money(value) {
    return "$" + value.toLocaleString("en-US");
  }

  /* -------------------------------------------------------
     Cart state
     ------------------------------------------------------- */
  var cart = loadCart();

  function loadCart() {
    var saved;
    try {
      saved = JSON.parse(localStorage.getItem(CART_KEY));
    } catch (err) {
      return []; // unreadable storage: start with an empty cart
    }
    if (!Array.isArray(saved)) return [];

    // Drop entries whose product is no longer on the page.
    return saved
      .filter(function (item) {
        return item && findProduct(item.id);
      })
      .map(function (item) {
        return {
          id: item.id,
          qty: clampQty(item.qty)
        };
      });
  }

  function saveCart() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch (err) {
      /* storage full or blocked: the cart still works for this visit */
    }
  }

  function clampQty(value) {
    var qty = Math.floor(Number(value));
    if (!qty || qty < 1) return 1;
    return Math.min(qty, MAX_QTY);
  }

  function cartCount() {
    return cart.reduce(function (sum, item) {
      return sum + item.qty;
    }, 0);
  }

  function cartTotal() {
    return cart.reduce(function (sum, item) {
      var product = findProduct(item.id);
      return sum + (product ? product.price * item.qty : 0);
    }, 0);
  }

  function addToCart(id) {
    var existing = null;
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].id === id) existing = cart[i];
    }
    if (existing) {
      existing.qty = clampQty(existing.qty + 1);
    } else {
      cart.push({ id: id, qty: 1 });
    }
    saveCart();
    renderCart();
  }

  function changeQty(id, delta) {
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].id !== id) continue;
      var next = cart[i].qty + delta;
      if (next < 1) {
        cart.splice(i, 1); // minus on the last item removes it
      } else {
        cart[i].qty = clampQty(next);
      }
      break;
    }
    saveCart();
    renderCart();
  }

  function removeFromCart(id) {
    cart = cart.filter(function (item) {
      return item.id !== id;
    });
    saveCart();
    renderCart();
  }

  /* -------------------------------------------------------
     Elements
     ------------------------------------------------------- */
  var cartBtn = document.getElementById("cartBtn");
  var cartCountEl = document.getElementById("cartCount");
  var cartDrawer = document.getElementById("cartDrawer");
  var cartOverlay = document.getElementById("cartOverlay");
  var cartClose = document.getElementById("cartClose");
  var cartItemsEl = document.getElementById("cartItems");
  var cartEmptyEl = document.getElementById("cartEmpty");
  var cartTotalEl = document.getElementById("cartTotal");
  var cartTotalCheckoutEl = document.getElementById("cartTotalCheckout");
  var toCheckoutBtn = document.getElementById("toCheckoutBtn");
  var backToCartBtn = document.getElementById("backToCart");
  var stepItems = document.getElementById("cartStepItems");
  var checkoutForm = document.getElementById("checkoutForm");
  var confirmation = document.getElementById("orderConfirmation");
  var buyerName = document.getElementById("buyerName");
  var buyerAddress = document.getElementById("buyerAddress");
  var formError = document.getElementById("formError");
  var confirmOrderNo = document.getElementById("confirmOrderNo");
  var confirmSummary = document.getElementById("confirmSummary");
  var confirmAddress = document.getElementById("confirmAddress");
  var continueShopping = document.getElementById("continueShopping");
  var toastNote = document.getElementById("toastNote");
  var resultInfo = document.getElementById("resultInfo");
  var productsEmpty = document.getElementById("productsEmpty");

  /* -------------------------------------------------------
     Rendering the cart
     ------------------------------------------------------- */
  function renderCart() {
    var count = cartCount();

    // header counter
    cartCountEl.textContent = count;
    cartCountEl.classList.toggle("is-empty", count === 0);

    // item rows
    cartItemsEl.innerHTML = "";
    cart.forEach(function (item) {
      var product = findProduct(item.id);
      if (!product) return;

      var row = document.createElement("li");
      row.className = "cart-item";

      var img = document.createElement("img");
      img.src = product.image;
      img.alt = product.name;
      img.loading = "lazy";

      var info = document.createElement("div");
      info.className = "cart-item-info";

      var name = document.createElement("p");
      name.className = "cart-item-name";
      name.textContent = product.name;

      var price = document.createElement("p");
      price.className = "cart-item-price";
      price.textContent = money(product.price) + " each";

      var controls = document.createElement("div");
      controls.className = "qty-controls";

      var minus = document.createElement("button");
      minus.type = "button";
      minus.className = "qty-btn";
      minus.textContent = "-";
      minus.setAttribute("aria-label", "Decrease quantity of " + product.name);
      minus.addEventListener("click", function () {
        changeQty(product.id, -1);
      });

      var qty = document.createElement("span");
      qty.className = "qty-value";
      qty.textContent = item.qty;

      var plus = document.createElement("button");
      plus.type = "button";
      plus.className = "qty-btn";
      plus.textContent = "+";
      plus.setAttribute("aria-label", "Increase quantity of " + product.name);
      plus.addEventListener("click", function () {
        changeQty(product.id, 1);
      });

      controls.appendChild(minus);
      controls.appendChild(qty);
      controls.appendChild(plus);

      info.appendChild(name);
      info.appendChild(price);
      info.appendChild(controls);

      var lineTotal = document.createElement("p");
      lineTotal.className = "cart-item-total";
      lineTotal.textContent = money(product.price * item.qty);

      var remove = document.createElement("button");
      remove.type = "button";
      remove.className = "cart-remove";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", "Remove " + product.name + " from cart");
      remove.addEventListener("click", function () {
        removeFromCart(product.id);
      });

      row.appendChild(img);
      row.appendChild(info);
      row.appendChild(lineTotal);
      row.appendChild(remove);
      cartItemsEl.appendChild(row);
    });

    cartEmptyEl.hidden = count > 0;
    cartItemsEl.hidden = count === 0;

    var total = money(cartTotal());
    cartTotalEl.textContent = total;
    cartTotalCheckoutEl.textContent = total;
    toCheckoutBtn.disabled = count === 0;
  }

  /* -------------------------------------------------------
     Cart drawer
     ------------------------------------------------------- */
  function openCart() {
    showStep("items");
    cartDrawer.classList.add("open");
    cartOverlay.classList.add("open");
    cartDrawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("cart-open");
    cartClose.focus();
  }

  function closeCart() {
    cartDrawer.classList.remove("open");
    cartOverlay.classList.remove("open");
    cartDrawer.setAttribute("aria-hidden", "true");
    document.body.classList.remove("cart-open");
  }

  function showStep(step) {
    stepItems.hidden = step !== "items";
    checkoutForm.hidden = step !== "checkout";
    confirmation.hidden = step !== "confirm";
  }

  cartBtn.addEventListener("click", openCart);
  cartClose.addEventListener("click", closeCart);
  cartOverlay.addEventListener("click", closeCart);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && cartDrawer.classList.contains("open")) {
      closeCart();
    }
  });

  /* -------------------------------------------------------
     Add to cart buttons
     ------------------------------------------------------- */
  Array.prototype.forEach.call(
    document.querySelectorAll(".add-to-cart"),
    function (button) {
      button.addEventListener("click", function () {
        var id = button.dataset.id;
        addToCart(id);
        var product = findProduct(id);
        showToast(product ? product.name + " added to cart" : "Added to cart");
      });
    }
  );

  var toastTimer = null;
  function showToast(message) {
    toastNote.textContent = message;
    toastNote.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastNote.classList.remove("show");
    }, 2200);
  }

  /* -------------------------------------------------------
     Category filters
     ------------------------------------------------------- */
  var filterButtons = Array.prototype.slice.call(
    document.querySelectorAll(".filter-btn")
  );
  var productCols = Array.prototype.slice.call(
    document.querySelectorAll(".product-col")
  );

  function applyFilter(category) {
    var shown = 0;

    productCols.forEach(function (col) {
      var match = category === "all" || col.dataset.category === category;
      col.classList.toggle("is-hidden", !match);
      if (match) shown++;
    });

    filterButtons.forEach(function (button) {
      var active = button.dataset.filter === category;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });

    resultInfo.textContent =
      category === "all"
        ? "Showing all " + shown + " products"
        : "Showing " + shown + " " + category.toLowerCase() + " products";

    productsEmpty.hidden = shown !== 0;
  }

  filterButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      applyFilter(button.dataset.filter);
    });
  });

  /* -------------------------------------------------------
     Checkout: details -> confirmation (no payment)
     ------------------------------------------------------- */
  toCheckoutBtn.addEventListener("click", function () {
    showStep("checkout");
    formError.hidden = true;
    buyerName.focus();
  });

  backToCartBtn.addEventListener("click", function () {
    showStep("items");
  });

  checkoutForm.addEventListener("submit", function (event) {
    event.preventDefault();

    var name = buyerName.value.trim();
    var address = buyerAddress.value.trim();

    if (name.length < 2) {
      showFormError("Please enter your full name.");
      buyerName.focus();
      return;
    }
    if (address.length < 6) {
      showFormError("Please enter a delivery address.");
      buyerAddress.focus();
      return;
    }

    var count = cartCount();
    var total = money(cartTotal());
    var orderNo = "ORD-" + String(Date.now()).slice(-6);

    confirmOrderNo.textContent = "Order " + orderNo;
    confirmSummary.textContent =
      count + (count === 1 ? " item" : " items") + " - " + total;
    confirmAddress.textContent = name + ", " + address;

    // The order is recorded; the cart starts fresh.
    cart = [];
    saveCart();
    renderCart();
    checkoutForm.reset();

    showStep("confirm");
    continueShopping.focus();
  });

  function showFormError(message) {
    formError.textContent = message;
    formError.hidden = false;
  }

  continueShopping.addEventListener("click", function () {
    showStep("items");
    closeCart();
  });

  /* -------------------------------------------------------
     Start
     ------------------------------------------------------- */
  renderCart();
  applyFilter("all");
})();
