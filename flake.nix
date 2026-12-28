{
  description = "Development environment for the Everywhen Foundry VTT system";

  inputs = {
    foundry-dev.url = "github:michalzc/foundry-dev";
    nixpkgs.follows = "foundry-dev/nixpkgs";
  };

  outputs =
    { foundry-dev, nixpkgs, ... }:
    let
      system = "x86_64-linux";
      systemId = (builtins.fromJSON (builtins.readFile ./src/system.json)).id;
      pkgs = nixpkgs.legacyPackages.${system};
      env = foundry-dev.lib.mkFoundryEnvironment {
        inherit system;
        foundry = {
          version = "14.371";
          sha256 = "sha256-AjqoPT3ACvnbHeIGU9Exf2N/24DPM+8PiIW0DPN5wec=";
        };
        nodejsMajor = 24;
        port = 33000;
        extraPackages = [
          foundry-dev.packages.${system}.backlog-md
          pkgs.gh
          pkgs.nix
          pkgs.nixd
          pkgs.nixfmt
        ];
        development = {
          packageType = "system";
          packageId = systemId;
          worldId = "ewhen-dev";
          worldTitle = "Everywhen Development";
          debugPort = 9223;
          autoJoin = "Gamemaster";
          test = {
            suites.smoke = "tests/foundry/smoke.mjs";
            suites.interactive = "tests/foundry/interactive.mjs";
            default = [ "smoke" "interactive" ];
            settings = [ "${systemId}.allSettings" ];
            allowedWorlds = [ "ewhen-dev" ];
          };
        };
      };
    in
    {
      devShells.${system} = {
        default = env.devShell;
        foundry = env.devShell;
      };
      apps.${system} = {
        start-foundry = env.app;
        start-dev = env.devApp;
      };
      packages.${system} = {
        foundryvtt = env.package;
        foundryvtt-14 = env.package;
        start-foundry = env.launcher;
        start-dev = env.devLauncher;
      };
      formatter.${system} = env.formatter;
    };
}
