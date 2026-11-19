
"use strict";

/*
 * Deixe vazio quando o HTML e a API estiverem na mesma origem.
 * Se houver um prefixo de rotas, inclua-o:
 * const API_BASE = "/api";
 *
 * Em outra origem, por exemplo:
 * const API_BASE = "http://localhost:3000";
 */
const API_BASE = "http://localhost:3000/api/";

/*
 * Origem usada para resolver imagens como /uploads/arquivo.jpg.
 * Se os arquivos estiverem em outro servidor, ajuste esta variável.
 */
const IMAGE_BASE = new URL(
    API_BASE || "/",
    window.location.origin
).origin;

const $ = (id) => document.getElementById(id);

const state = {
    products: [],
    editingId: null,
    deletingProduct: null,
    loading: false,
    saving: false,
    deleting: false,
    previewURL: null
};

const currency = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
});

const productDialog = $("productDialog");
const deleteDialog = $("deleteDialog");
const form = $("productForm");

function endpoint(path) {
    let rota = API_BASE.replace(/\/$/, "") + path;
    console.log(rota);

    return API_BASE.replace(/\/$/, "") + path;
}

function showMessage(element, text, error = false) {
    element.textContent = text;
    element.classList.toggle("error", error);
    element.hidden = !text;
}

function clean(value) {
    return String(value ?? "").trim();
}

function searchable(value) {
    return clean(value)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLocaleLowerCase("pt-BR");
}

function formatMoney(value) {
    const number = Number(value);
    return Number.isFinite(number) ? currency.format(number) : "—";
}

/*
 * Retorna um decimal canônico, como "12.90".
 * A validação limita o valor à precisão decimal(10, 2).
 * Não aceita separadores de milhar.
 */
function decimal(value, label) {
    const text = clean(value);

    if (!/^\d{1,8}([.,]\d{1,2})?$/.test(text)) {
        throw new Error(
            `${label}: informe um valor entre 0 e 99999999,99, ` +
            "com até duas casas decimais e sem separador de milhar."
        );
    }

    return Number(text.replace(",", ".")).toFixed(2);
}

function editableMoney(value) {
    const number = Number(value);
    return Number.isFinite(number)
        ? number.toFixed(2).replace(".", ",")
        : "";
}

/*
 * Somente caminhos/URLs HTTP(S) são exibidos em elementos de imagem.
 * URLs temporárias de arquivos locais são usadas separadamente.
 */
function resolveImage(value) {
    const text = clean(value);
    if (!text) return "";

    try {
        const url = new URL(text, IMAGE_BASE + "/");
        return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
        return "";
    }
}

async function request(path, options = {}) {
    let response;

    try {
        response = await fetch(endpoint(path), options);
    } catch {
        throw new Error(
            "Não foi possível conectar ao servidor. Verifique sua conexão e o endereço da API."
        );
    }

    const text = await response.text();
    let data = null;

    if (text) {
        try {
            data = JSON.parse(text);
        } catch {
            if (response.ok) {
                throw new Error("O servidor retornou uma resposta que não é JSON.");
            }
        }
    }

    if (!response.ok) {
        const message =
            data?.error ||
            data?.erro ||
            data?.mensagem ||
            `Não foi possível concluir a solicitação (HTTP ${response.status}).`;

        throw new Error(String(message));
    }

    return data;
}

function setListState(title, description) {
    $("listState").replaceChildren();

    const heading = document.createElement("h3");
    heading.textContent = title;

    const paragraph = document.createElement("p");
    paragraph.textContent = description;

    $("listState").append(heading, paragraph);
    $("listState").hidden = false;
    $("tableWrapper").hidden = true;
}

function updateStats() {
    $("totalProducts").textContent = state.products.length;
    $("navCount").textContent = state.products.length;

    $("totalCategories").textContent = new Set(
        state.products.map(p => clean(p.category)).filter(Boolean)
    ).size;

    $("totalDiscounts").textContent = state.products.filter(
        p => Number(p.oldPrice) > Number(p.price)
    ).length;
}

function updateCategoryFilter() {
    const select = $("categoryFilter");
    const previous = select.value;
    const categories = new Map();

    for (const product of state.products) {
        const key = clean(product.category);
        if (key && !categories.has(key)) {
            categories.set(key, clean(product.categoryLabel) || key);
        }
    }

    select.replaceChildren(new Option("Todas as categorias", ""));

    [...categories.entries()]
        .sort((a, b) => a[1].localeCompare(b[1], "pt-BR"))
        .forEach(([value, label]) => {
            select.add(new Option(`${label} (${value})`, value));
        });

    select.value = categories.has(previous) ? previous : "";
}

function makeCell(text, className = "") {
    const cell = document.createElement("td");
    cell.textContent = text;
    if (className) cell.className = className;
    return cell;
}

function imagePlaceholder() {
    const placeholder = document.createElement("span");
    placeholder.className = "thumbnail-placeholder";
    placeholder.textContent = "Sem imagem";
    return placeholder;
}

function createProductRow(product) {
    const row = document.createElement("tr");

    const productCell = document.createElement("td");
    const container = document.createElement("div");
    container.className = "product-cell";

    const imageURL = resolveImage(product.image);

    if (imageURL) {
        const image = document.createElement("img");
        image.className = "thumbnail";
        image.src = imageURL;
        image.alt = "";
        image.loading = "lazy";
        image.addEventListener("error", () => {
            image.replaceWith(imagePlaceholder());
        }, { once: true });
        container.append(image);
    } else {
        container.append(imagePlaceholder());
    }

    const info = document.createElement("div");
    const name = document.createElement("span");
    name.className = "product-name";
    name.textContent = clean(product.name) || "Produto sem nome";

    const id = document.createElement("span");
    id.className = "product-id";
    id.textContent = `ID #${product.id}`;

    info.append(name, id);
    container.append(info);
    productCell.append(container);

    const categoryCell = document.createElement("td");
    const categoryLabel = document.createElement("span");
    categoryLabel.className = "category-label";
    categoryLabel.textContent =
        clean(product.categoryLabel) || clean(product.category) || "Sem categoria";

    const categoryKey = document.createElement("span");
    categoryKey.className = "category-key";
    categoryKey.textContent = clean(product.category);

    categoryCell.append(categoryLabel, categoryKey);

    const badgeCell = document.createElement("td");
    if (clean(product.badge)) {
        const badge = document.createElement("span");
        badge.className = "badge";
        badge.textContent = product.badge;
        badgeCell.append(badge);
    } else {
        badgeCell.textContent = "—";
    }

    const actionsCell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "actions";

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "action-btn";
    edit.textContent = "Editar";
    edit.setAttribute("aria-label", `Editar ${product.name}`);
    edit.addEventListener("click", () => openProduct(product));

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "action-btn delete";
    remove.textContent = "Excluir";
    remove.setAttribute("aria-label", `Excluir ${product.name}`);
    remove.addEventListener("click", () => openDelete(product));

    actions.append(edit, remove);
    actionsCell.append(actions);

    row.append(
        productCell,
        categoryCell,
        makeCell(clean(product.unit) || "—"),
        makeCell(formatMoney(product.price), "price"),
        makeCell(formatMoney(product.oldPrice), "old-price"),
        badgeCell,
        actionsCell
    );

    return row;
}

function renderProducts() {
    const term = searchable($("search").value);
    const category = $("categoryFilter").value;

    const filtered = state.products.filter(product => {
        const matchesCategory =
            !category || clean(product.category) === category;

        const haystack = searchable([
            product.id,
            product.name,
            product.category,
            product.categoryLabel
        ].join(" "));

        return matchesCategory && haystack.includes(term);
    });

    $("productRows").replaceChildren();
    $("listSummary").textContent =
        `Exibindo ${filtered.length} de ${state.products.length} produto(s).`;

    if (!filtered.length) {
        setListState(
            state.products.length
                ? "Nenhum produto encontrado"
                : "Seu catálogo está vazio",
            state.products.length
                ? "Ajuste a busca ou o filtro de categoria."
                : 'Clique em "Novo produto" para cadastrar o primeiro item.'
        );
        return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach(product => fragment.append(createProductRow(product)));
    $("productRows").append(fragment);

    $("tableCaption").textContent =
        `${filtered.length} produto(s) encontrado(s)`;
    $("listState").hidden = true;
    $("tableWrapper").hidden = false;
}

/*
 * Retorna false se a recarga falhar.
 * Após uma gravação, isso permite informar que a alteração foi
 * concluída, mas a lista ainda não pôde ser sincronizada.
 */
async function loadProducts() {
    if (state.loading) return false;

    state.loading = true;
    $("reload").disabled = true;
    $("newProduct").disabled = true;
    $("search").disabled = true;
    $("categoryFilter").disabled = true;
    $("catalogo").setAttribute("aria-busy", "true");
    $("listSummary").textContent = "Carregando catálogo...";

    setListState("Carregando produtos...", "Consultando o servidor.");

    try {
        const products = await request("/produto/listar");

        if (!Array.isArray(products)) {
            throw new Error("A rota de listagem não retornou uma lista de produtos.");
        }

        state.products = products;
        updateStats();
        updateCategoryFilter();
        renderProducts();
        return true;
    } catch (error) {
        setListState("Não foi possível carregar o catálogo", error.message);
        $("listSummary").textContent =
            'Clique em "Atualizar lista" para tentar novamente.';
        return false;
    } finally {
        state.loading = false;
        $("reload").disabled = false;
        $("newProduct").disabled = false;
        $("search").disabled = false;
        $("categoryFilter").disabled = false;
        $("catalogo").removeAttribute("aria-busy");
    }
}

function releasePreviewURL() {
    if (state.previewURL) {
        URL.revokeObjectURL(state.previewURL);
        state.previewURL = null;
    }
}

function setPreview(url) {
    const preview = $("imagePreview");
    preview.replaceChildren();

    if (!url) {
        preview.textContent = "Sem imagem";
        return;
    }

    const image = document.createElement("img");
    image.src = url;
    image.alt = "Prévia da imagem do produto";
    image.addEventListener("error", () => {
        preview.textContent = "Imagem indisponível";
    }, { once: true });

    preview.append(image);
}


function openProduct(product = null) {
    form.reset();
    releasePreviewURL();
    showMessage($("formMessage"), "");

    const editing = product !== null;
    state.editingId = editing ? product.id : null;

    $("dialogTitle").textContent = editing
        ? "Editar produto"
        : "Novo produto";

    $("dialogDescription").textContent = editing
        ? `Atualize os dados do produto #${product.id}.`
        : "Preencha os dados para adicionar um item ao catálogo.";

    $("saveProduct").textContent = editing
        ? "Salvar alterações"
        : "Cadastrar produto";

    $("imageFile").required = !editing;
    $("imageFile").disabled = false;

    if (editing) {
        ["name", "category", "categoryLabel", "unit", "badge"].forEach(key => {
            $(key).value = product[key] ?? "";
        });

        $("price").value = editableMoney(product.price);
        $("oldPrice").value = editableMoney(product.oldPrice);

        // Mostra a imagem atual do produto.
        setPreview(resolveImage(product.image));

    } else {
        setPreview("");
    }

    productDialog.showModal();
    $("name").focus();
}


function closeProduct() {
    if (!state.saving) productDialog.close();
}

function setSaving(saving) {
    state.saving = saving;
    $("productFields").disabled = saving;
    $("saveProduct").disabled = saving;
    $("cancelProduct").disabled = saving;
    $("closeProduct").disabled = saving;

    $("saveProduct").textContent = saving
        ? "Salvando..."
        : state.editingId !== null
            ? "Salvar alterações"
            : "Cadastrar produto";
}


form.addEventListener("submit", async event => {
    event.preventDefault();

    if (state.saving) return;

    showMessage($("formMessage"), "");

    try {
        const data = {
            name: clean($("name").value),
            category: clean($("category").value),
            categoryLabel: clean($("categoryLabel").value),
            unit: clean($("unit").value),
            price: decimal($("price").value, "Preço atual"),
            oldPrice: decimal($("oldPrice").value, "Preço anterior"),
            badge: clean($("badge").value)
        };

        if (!data.name) {
            throw new Error("Informe o nome do produto.");
        }

        const editing = state.editingId !== null;
        const file = $("imageFile").files[0];

        if (!editing && !file) {
            throw new Error("Selecione uma imagem para cadastrar o produto.");
        }

        if (file && !file.type.startsWith("image/")) {
            throw new Error("Selecione um arquivo de imagem válido.");
        }

        let path;
        let options;

        const body = new FormData();

        Object.entries(data).forEach(([key, value]) => {
            body.append(key, value);
        });

        // Só envia uma nova imagem quando o usuário seleciona um arquivo.
        if (file) {
            body.append("image", file);
        }

        if (editing) {
            path = `/produto/atualizar/${encodeURIComponent(state.editingId)}`;
        } else {
            path = "/produto/cadastrar";
        }

        options = {
            method: "POST",
            body
        };

        setSaving(true);

        // Aguarda a confirmação do servidor.
        await request(path, options);

        // Somente após o sucesso removemos a imagem selecionada.
        form.reset();
        releasePreviewURL();
        setPreview("");

        setSaving(false);

        productDialog.close();

        const updated = await loadProducts();

        showMessage(
            $("globalMessage"),
            updated
                ? editing
                    ? "Produto atualizado com sucesso."
                    : "Produto cadastrado com sucesso."
                : "Produto salvo com sucesso, mas não foi possível recarregar o catálogo. Atualize a lista.",
            !updated
        );

    } catch (error) {
        // Em caso de erro, preserva a imagem e os dados do formulário.
        showMessage($("formMessage"), error.message, true);

    } finally {
        setSaving(false);
    }
});



$("imageFile").addEventListener("change", () => {
    showMessage($("formMessage"), "");

    const file = $("imageFile").files[0];

    if (!file) {
        return;
    }

    if (!file.type.startsWith("image/")) {
        $("imageFile").value = "";

        showMessage(
            $("formMessage"),
            "Selecione um arquivo de imagem válido.",
            true
        );

        return;
    }

    releasePreviewURL();

    state.previewURL = URL.createObjectURL(file);

    setPreview(state.previewURL);
});

function openDelete(product) {
    state.deletingProduct = product;
    $("deleteDescription").textContent =
        `Você está prestes a excluir "${product.name}" (ID #${product.id}).`;
    showMessage($("deleteMessage"), "");
    deleteDialog.showModal();
    $("cancelDelete").focus();
}

$("confirmDelete").addEventListener("click", async () => {
    if (state.deleting || !state.deletingProduct) return;

    state.deleting = true;
    $("confirmDelete").disabled = true;
    $("cancelDelete").disabled = true;
    $("confirmDelete").textContent = "Excluindo...";
    showMessage($("deleteMessage"), "");

    try {
        await request(
            `/produto/apagar/${encodeURIComponent(state.deletingProduct.id)}`,
            { method: "POST" }
        );

        deleteDialog.close();
        state.deletingProduct = null;

        const updated = await loadProducts();

        showMessage(
            $("globalMessage"),
            updated
                ? "Produto excluído com sucesso."
                : "O produto foi excluído, mas não foi possível recarregar o catálogo. Atualize a lista.",
            !updated
        );
    } catch (error) {
        showMessage($("deleteMessage"), error.message, true);
    } finally {
        state.deleting = false;
        $("confirmDelete").disabled = false;
        $("cancelDelete").disabled = false;
        $("confirmDelete").textContent = "Excluir produto";
    }
});

$("newProduct").addEventListener("click", () => openProduct());
$("closeProduct").addEventListener("click", closeProduct);
$("cancelProduct").addEventListener("click", closeProduct);

$("cancelDelete").addEventListener("click", () => {
    if (!state.deleting) deleteDialog.close();
});

$("reload").addEventListener("click", async () => {
    showMessage($("globalMessage"), "");
    await loadProducts();
});

$("search").addEventListener("input", renderProducts);
$("categoryFilter").addEventListener("change", renderProducts);

productDialog.addEventListener("cancel", event => {
    if (state.saving) event.preventDefault();
});

deleteDialog.addEventListener("cancel", event => {
    if (state.deleting) event.preventDefault();
});

productDialog.addEventListener("close", releasePreviewURL);

deleteDialog.addEventListener("close", () => {
    state.deletingProduct = null;
});

loadProducts();