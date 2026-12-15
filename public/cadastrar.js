
document.addEventListener("DOMContentLoaded", function () {
    const formCadastro = document.getElementById("formCadastro");
    const inputImagem = document.getElementById("imagem_vendedor");
    const previewContainer = document.getElementById("preview-container");
    const previewImagem = document.getElementById("preview-imagem");
    const btnCadastrar = document.getElementById("btnCadastrar");

    inputImagem.addEventListener("change", function () {
        const arquivo = this.files[0];

        if (!arquivo) {
            previewContainer.style.display = "none";
            previewImagem.removeAttribute("src");
            return;
        }

        const formatosPermitidos = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!formatosPermitidos.includes(arquivo.type)) {
            alert("Selecione uma imagem JPG, JPEG ou PNG.");
            this.value = "";
            previewContainer.style.display = "none";
            previewImagem.removeAttribute("src");

            return;
        }

        // Limite de 5 MB
        if (arquivo.size > 5 * 1024 * 1024) {
            alert("A imagem deve ter no máximo 5 MB.");

            this.value = "";
            previewContainer.style.display = "none";
            previewImagem.removeAttribute("src");

            return;
        }

        const leitor = new FileReader();

        leitor.onload = function (evento) {
            previewImagem.src = evento.target.result;
            previewContainer.style.display = "block";
        };

        leitor.readAsDataURL(arquivo);
    });


    // =====================================================
    // CADASTRO DO VENDEDOR
    // =====================================================

    formCadastro.addEventListener("submit", async (event) => {
        event.preventDefault();
        // Verifica os campos obrigatórios

        if (!formCadastro.checkValidity()) {
            formCadastro.reportValidity();

            return;
        }

        // Recupera a imagem selecionada
        const arquivo = inputImagem.files[0];
        if (!arquivo) {
            alert("Selecione uma imagem para o cadastro.");

            return;
        }

        // Verifica o tamanho da senha
        const senha = document.getElementById("senha_vendedor").value;

        if (senha.length < 8) {
            alert("A senha deve possuir pelo menos 8 caracteres.");
            return;
        }

        // Cria o FormData com todos os campos do formulário
        const dados = new FormData(formCadastro);

        // Impede múltiplos envios
        btnCadastrar.disabled = true;

        btnCadastrar.querySelector("span").textContent = "Cadastrando...";
        try {
            const response = await fetch(
                "http://localhost:3000/api/vendedor/cadastrar",
                {
                    method: "POST",
                    body: dados
                }
            );

            // Converte a resposta do servidor para JSON
            const resultado = await response.json();

            // Verifica se houve erro no cadastro
            if (!response.ok) {

                throw new Error(
                    resultado.mensagem ||
                    resultado.error ||
                    "Não foi possível cadastrar o vendedor."
                );
            }

            // Exibe a mensagem retornada pelo controller
            alert(resultado.mensagem);

            // Limpa os campos do formulário
            formCadastro.reset();

            // Esconde a pré-visualização da imagem
            previewContainer.style.display = "none";
            previewImagem.removeAttribute("src");

            // Redireciona para a página de login
            window.location.href = "entrar.html";
        } catch (error) {
            console.error("Erro ao cadastrar vendedor:", error);

            alert(error.message || "Erro ao conectar com o servidor.");

        } finally {
            // Restaura o botão
            btnCadastrar.disabled = false;
            btnCadastrar.querySelector("span").textContent = "Cadastrar";
        }
    });
});
