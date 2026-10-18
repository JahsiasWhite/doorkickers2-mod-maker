import React from 'react';
import BackButton from './components/BackButton';

const HowToUseMods = () => {
  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 p-8">
      <BackButton text={'Main Menu'} />

      {/* <h1 className="text-3xl font-bold text-white mb-8">How to Use</h1> */}

      <div className="text-xl space-y-6 max-w-3xl mx-auto">
        <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
          <h2 className="text-xl font-semibold text-white">Installing Mods</h2>
          <ol className="text-gray-400 mt-2 list-decimal pl-6 space-y-2">
            <li>Download the ZIP from the mod page.</li>
            <li>
              Open{' '}
              <code className="text-gray-200">
                %LOCALAPPDATA%\KillHouseGames\DoorKickers2\mods\
              </code>{' '}
              (paste it into the File Explorer address bar).
            </li>
            <li>
              Extract the ZIP there. It contains one folder named after your
              mod, with mod.xml inside.
            </li>
            <li>Launch the game and enable the mod in the Mods menu.</li>
          </ol>
        </div>

        <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
          <h2 className="text-xl font-semibold text-white">
            Uploading to Steam Workshop
          </h2>
          <p className="text-gray-400 mt-2">
            Extract the ZIP into{' '}
            <code className="text-gray-200">
              %LOCALAPPDATA%\KillHouseGames\DoorKickers2\mods_upload\
            </code>{' '}
            instead. In the game's Mods menu the mod shows a blue upload arrow.
            Don't keep mods in the game's install folder; updates can remove
            them.
          </p>
        </div>

        <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
          <h2 className="text-xl font-semibold text-white">Testing Tips</h2>
          <ul className="text-gray-400 mt-2 list-disc pl-6 space-y-2">
            <li>
              Turn on dev mode to see errors: in Options, click the OPTIONS
              title 10 times until DEV appears, then restart. Look for "Error"
              lines in the log window. Turn it off the same way when you're
              done.
            </li>
            <li>
              Reload without restarting: Ctrl+T (textures), Ctrl+R (UI),
              Ctrl+Shift+R (most things, including models).
            </li>
          </ul>
        </div>

        <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
          <h2 className="text-xl font-semibold text-white">Contribute</h2>
          <p className="text-gray-400 mt-2">
            This tool is open source! If you'd like to contribute or check out
            the code, you can find it here:
          </p>

          <a
            href="https://github.com/jahsiaswhite/doorkickers2-mod-maker"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-400 flex items-center mt-3 w-fit"
          >
            <svg
              className="mr-1"
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 30 30"
            >
              <path
                fill="rgb(96 165 250 / var(--tw-text-opacity, 1))"
                d="M15,3C8.373,3,3,8.373,3,15c0,5.623,3.872,10.328,9.092,11.63C12.036,26.468,12,26.28,12,26.047v-2.051c-0.487,0-1.303,0-1.508,0c-0.821,0-1.551-0.353-1.905-1.009c-0.393-0.729-0.461-1.844-1.435-2.526c-0.289-0.227-0.069-0.486,0.264-0.451c0.615,0.174,1.125,0.596,1.605,1.222c0.478,0.627,0.703,0.769,1.596,0.769c0.433,0,1.081-0.025,1.691-0.121c0.328-0.833,0.895-1.6,1.588-1.962c-3.996-0.411-5.903-2.399-5.903-5.098c0-1.162,0.495-2.286,1.336-3.233C9.053,10.647,8.706,8.73,9.435,8c1.798,0,2.885,1.166,3.146,1.481C13.477,9.174,14.461,9,15.495,9c1.036,0,2.024,0.174,2.922,0.483C18.675,9.17,19.763,8,21.565,8c0.732,0.731,0.381,2.656,0.102,3.594c0.836,0.945,1.328,2.066,1.328,3.226c0,2.697-1.904,4.684-5.894,5.097C18.199,20.49,19,22.1,19,23.313v2.734c0,0.104-0.023,0.179-0.035,0.268C23.641,24.676,27,20.236,27,15C27,8.373,21.627,3,15,3z"
              />
            </svg>
            GitHub Repository
          </a>
        </div>
      </div>
    </div>
  );
};

export default HowToUseMods;
