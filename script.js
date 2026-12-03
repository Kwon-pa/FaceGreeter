
let lastPerson = "";
let lastSpeakTime = 0;

function sayHello(name) {

    const now = Date.now();

    if(
        lastPerson === name &&
        now - lastSpeakTime < 15000
    ) {
        return;
    }

    lastPerson = name;
    lastSpeakTime = now;

    const msg =
        new SpeechSynthesisUtterance(
            name + " 안녕"
        );

    msg.lang = "ko-KR";

    speechSynthesis.speak(msg);
}

let net;
let model;
let trainingData = [];
let trainingLabels = [];
let trainingClassNames = [];

let currentCamera =
    "environment";

let labels = [

    "Person1",

    "Person2",

    "Person3",

    "Person4",

    "Person5"
];

const savedLeft =
    localStorage.getItem(
        "roiLeft"
    );

const savedTop =
    localStorage.getItem(
        "roiTop"
    );

const savedSize =
    localStorage.getItem(
        "roiSize"
    );

const savedLabels =
    localStorage.getItem(
        "labels"
    );

if(savedLabels) {

    labels =
        JSON.parse(
            savedLabels
        );
}

let counts = {};

for(const label of labels) {

    counts[label] = 0;
}

let roiSize = 224;

const cropCanvas =
    document.getElementById(
        "cropCanvas"
    );

const cropCtx =
    cropCanvas.getContext("2d");

const webcamElement =
    document.getElementById("webcam");

//const roiCanvas =
          //      document.getElementById(
           //         "roiCanvas"
          //      );
//const roiCtx =
   // roiCanvas.getContext("2d");

const roiBox =
    document.getElementById(
        "roiBox"
    );

const resizeHandle =
    document.getElementById(
        "resizeHandle"
    );

let dragging = false;

let resizing = false;

let offsetX = 0;
let offsetY = 0;

resizeHandle.addEventListener(
    "mousedown",
    e => {

        resizing = true;

        startSize =
            roiBox.offsetWidth;

        resizeStartX =
            e.pageX;

        resizeStartY =
            e.pageY;

        console.log(
            "RESIZE START"
        );
    }
);

resizeHandle.addEventListener(
    "touchstart",
    e => {

        const touch =
            e.touches[0];

        resizing = true;

        startSize =
            roiBox.offsetWidth;

        resizeStartX =
            touch.pageX;

        resizeStartY =
            touch.pageY;

        e.preventDefault();
    }
);

roiBox.addEventListener(
    "mousedown",
    e => {

        dragging = true;

        offsetX = e.offsetX;
        offsetY = e.offsetY;
    }
);

roiBox.addEventListener(
    "touchstart",
    e => {

        const touch =
            e.touches[0];

        dragging = true;

        const rect =
            roiBox.getBoundingClientRect();

        offsetX =
            touch.clientX
            - rect.left;

        offsetY =
            touch.clientY
            - rect.top;

        e.preventDefault();
    }
);

document.addEventListener(
    "mouseup",
    () => {

        dragging = false;

        resizing = false;
    }
);

document.addEventListener(
    "touchend",
    () => {

        dragging = false;

        resizing = false;
    }
);

document.addEventListener(
    "mousemove",
    e => {
        if(resizing) {

            let dx =
                e.pageX -
                resizeStartX;

            let dy =
                e.pageY -
                resizeStartY;

            let size =
                startSize +
                Math.max(dx, dy);

            if(size < 50)
                size = 50;

            roiBox.style.width =
                size + "px";

            roiBox.style.height =
                size + "px";

            roiSize = size;

            saveROI();

            return;
        }


        if(!dragging)
            return;

        roiBox.style.left =
            (e.pageX
             - roiBox.parentElement.offsetLeft
             - offsetX)
            + "px";

        roiBox.style.top =
            (e.pageY
             - roiBox.parentElement.offsetTop
             - offsetY)
            + "px";

            saveROI();
    }
);

document.addEventListener(
    "touchmove",
    e => {

        const touch =
            e.touches[0];

        if(resizing) {

            let dx =
                touch.pageX
                - resizeStartX;

            let dy =
                touch.pageY
                - resizeStartY;

            let size =
                startSize
                + Math.max(dx,dy);

            if(size < 50)
                size = 50;

            roiBox.style.width =
                size + "px";

            roiBox.style.height =
                size + "px";

            roiSize = size;

            return;
        }

        if(!dragging)
            return;

        roiBox.style.left =
            (
                touch.pageX
                - roiBox.parentElement.offsetLeft
                - offsetX
            )
            + "px";

        roiBox.style.top =
            (
                touch.pageY
                - roiBox.parentElement.offsetTop
                - offsetY
            )
            + "px";

        e.preventDefault();
    },
    { passive:false }
);

async function setupCamera() {

    try {

        //alert("setupCamera start");

        const stream =
            await navigator.mediaDevices.getUserMedia({
                video: {
                     facingMode:
                       currentCamera
                }
            });

        //alert("camera success");

        webcamElement.srcObject = stream;

        webcamElement.style.transform =
            "scaleX(1)";


        return new Promise(resolve => {

            webcamElement.onloadedmetadata =
                () => resolve();

        });

    } catch(error) {

        alert(
             "Camera Error : "
             + error.name
             + "\n"
             + error.message
        );

        console.error(error);
    }
}

async function addExample(label) {

    const roiImage =
        cropROI();

    const activation =
        net.infer(
            roiImage,
            true
        );

    const data =
        await activation.data();

    trainingData.push(
        Array.from(data)
    );

    trainingLabels.push(
        labels.indexOf(label)
    );

    trainingClassNames.push(
        label
    );

    //console.log(
    //    trainingData.length,
    //    trainingLabels.length,
    //    trainingClassNames.length
    //);

    //console.log(
    //    trainingClassNames
    //);

    counts[label]++;

    let text = "";

    for(const label of labels) {

        text +=
            `${label}:${counts[label]}\n`;
    }

    document.getElementById(
        "counts"
    ).innerText =
        text;

    /*trainingData.push(
        embedding.arraySync()
    );

    trainingLabels.push(
        label
    );
    */

    saveTrainingData();

    //console.log(
    //    trainingData[trainingData.length - 1]
    //);

}

localStorage.clear();

console.log(
    "ALL DATA CLEARED"
);

async function app() {

    if(
        "serviceWorker" in navigator
    ) {

        navigator.serviceWorker
            .register(
                "./service-worker.js"
            )
            .then(() => {

                console.log(
                    "SW Registered"
                );

            })
            .catch(err => {

                console.error(err);

            });
    }

    await setupCamera();

    loadTrainingData();

    if(savedLeft) {

        roiBox.style.left =
            savedLeft;

        roiBox.style.top =
            savedTop;

        roiSize =
            Number(savedSize);

        roiBox.style.width =
            roiSize + "px";

        roiBox.style.height =
            roiSize + "px";
    }

    net = await mobilenet.load();

    document
        .getElementById("train")
        .onclick = trainModel;

    document
        .getElementById("save")
        .onclick = saveModel;

    document
        .getElementById("load")
        .onclick = loadModel;

    const cameraBtn =
        document.getElementById(
            "switchCamera"
        );

    if(cameraBtn) {

        cameraBtn.onclick =
            async () => {

                currentCamera =
                    currentCamera ===
                    "user"
                    ?
                    "environment"
                    :
                    "user";

                    /*if(currentCamera === "user") {

                        webcamElement.style.transform =
                            "scaleX(-1)";

                    } else {

                        webcamElement.style.transform =
                            "scaleX(1)";
                    }*/

                //webcamElement.style.transform =
                //    "scaleX(1)";

                const stream =
                    webcamElement.srcObject;

                if(stream) {

                    stream
                        .getTracks()
                        .forEach(
                            track =>
                                track.stop()
                        );
                }

                await setupCamera();

                loadTrainingData();
            };
    }
    document
        .getElementById("addClass")
        .onclick = () => {

            const name =
                document
                .getElementById(
                    "newClass"
                )
                .value;

            if(!name)
                return;

            labels.push(name);

            counts[name] = 0;

            trainingClassNames =
                trainingClassNames.filter(
                    className =>
                        className !== name
                );

            console.log(
                trainingClassNames
            );

            createClassButton(name);

            localStorage.setItem(
                "labels",
                JSON.stringify(labels)
            );

            //console.log(labels);
        };

    /*

    document
        .getElementById("roiPlus")
        .onclick = () => {

            roiSize += 20;

            roiBox.style.width =
                roiSize + "px";

            roiBox.style.height =
                roiSize + "px";
        };

    */

    document
         .getElementById(
             "exportProject"
         )
         .onclick =
             exportProject;

    document
        .getElementById(
            "importButton"
        )
        .onclick =
            () => {

                document
                    .getElementById(
                        "importProject"
                    )
                    .click();
            }

    document
        .getElementById(
            "importProject"
        )
        .addEventListener(
            "change",
            importProject
        );

    /*

    document
        .getElementById("roiMinus")
        .onclick = () => {

            roiSize -= 20;

            if(roiSize < 50)
                roiSize = 50;

            roiBox.style.width =
                roiSize + "px";

            roiBox.style.height =
                roiSize + "px";
        };

    */

    for(const label of labels) {

        createClassButton(label);
    }

    console.log("Ready!");
    await autoLoadModel();
}

app();

console.log("DENSE VERSION");

async function trainModel() {

    model = tf.sequential();

    model.add(
        tf.layers.dense({
            inputShape: [1024],
            units: 128,
            activation: "relu"
        })
    );

    model.add(
        tf.layers.dense({
            units: labels.length,
            activation: "softmax"
        })
    );

    model.compile({
        optimizer: "adam",
        loss: "sparseCategoricalCrossentropy",
        metrics: ["accuracy"]
    });

    const xs =
        tf.tensor2d(trainingData);

    const ys =
        tf.tensor1d(
            trainingLabels
        );

    await model.fit(xs, ys, {
        epochs: 30,

        callbacks: {
            onEpochEnd:
                (epoch, logs) => {

                console.log(
                    "Epoch:",
                    epoch,
                    "Loss:",
                    logs.loss
                );
            }
        }
    });

    console.log(
        "Training Complete!"
    );

    predict();
}

async function predict() {

    while(true) {

        if(model) {

            const roiImage =
                cropROI();

            const activation =
                net.infer(
                    roiImage,
                    true
                );

            const data =
                await activation.data();

            const xs =
                tf.tensor2d(
                    [Array.from(data)]
                );

            const prediction =
                model.predict(xs);

            const values =
                await prediction.data();


            let maxIndex = 0;

            for(let i = 1; i < values.length; i++) {

                if(values[i] > values[maxIndex]) {

                    maxIndex = i;
                }
            }

            const maxValue =
                values[maxIndex];

            let label =
                labels[maxIndex];

            if(maxValue < 0.95) {

                label = "Unknown";

            } else {

                sayHello(label);
            }

            const ranking = [];

            let resultText =
                `<h2>${label}</h2>`;

            for(let i = 0; i < labels.length; i++) {

                ranking.push({

                    label: labels[i],

                    score: values[i]
                });
            }

            ranking.sort(

                (a, b) =>

                    b.score - a.score
            );

            //console.log(
            //    ranking
            //)

            for(let i = 0; i < ranking.length; i++) {
                const color =
                    i === 0
                    ? "limegreen"
                    : "black";
                resultText +=
            `       <div style="color:${color};
                                font-size:20px;
                                font-weight:bold;
                                margin:8px;">

                    ${i + 1}. ${ranking[i].label}
                    : ${(ranking[i].score * 100)
                        .toFixed(1)}%
                 </div>`;
            }

            document.getElementById(
                "prediction"
            ).innerHTML =
                resultText;
        }

        await tf.nextFrame();
    }
}

async function saveModel() {

    await model.save(
        "downloads://mug-mouse-phone"
    );

    await model.save(
        "localstorage://roi-model"
    );

    console.log(
            "Model Saved!"
        );
}

async function autoLoadModel() {

    try {

        model =
            await tf.loadLayersModel(
                "localstorage://roi-model"
            );

        console.log(
            "Auto Model Loaded!"
        );

        predict();
    }
    catch(error) {

        console.log(
            "No saved model"
        );
    }
}

async function loadModel() {

    const files =
        document.getElementById(
            "loadModel"
        ).files;

    model =
        await tf.loadLayersModel(
            tf.io.browserFiles(
                [files[0], files[1]]
            )
        );

    console.log(
        "Model Loaded!"
    );

    console.log(
            "Model Loaded!"
        );

    console.log(
            "CALL PREDICT"
        );

    predict();
}



async function startROIPreview() {

           function draw() {

               //updateROI();

               requestAnimationFrame(draw);
           }

           draw();
       }

function createClassButton(name) {

    const container =
        document.createElement(
            "span"
        );

    const button =
        document.createElement(
            "button"
        );

    button.innerText = name;

    button.onclick =
        () => addExample(name);

    const removeButton =
        document.createElement(
            "button"
        );

    removeButton.innerText = "X";

    removeButton.onclick =
        () => {

            labels =
                labels.filter(
                    label =>
                        label !== name
                );

            delete counts[name];

            localStorage.setItem(
                "labels",
                JSON.stringify(labels)
            );

            container.remove();
        };

   container.appendChild(
       button
   );

   const renameButton =
       document.createElement(
           "button"
       );

   const resetButton =
       document.createElement(
           "button"
       );

   resetButton.innerText =
       "Reset";

   renameButton.innerText =
       "Rename";

   renameButton.onclick =
       () => {

           const newName =
               prompt(
                   "New class name",
                   name
               );

           if(!newName)
               return;

           const index =
               labels.indexOf(name);

           labels[index] =
               newName;

           counts[newName] =
               counts[name] ?? 0;

           delete counts[name];

           saveTrainingData();

           button.innerText =
               newName;

           localStorage.setItem(
               "labels",
               JSON.stringify(labels)
           );
       };

 container.appendChild(
     renameButton
 );

 container.appendChild(
     resetButton
 );

resetButton.onclick =
    () => {

    if(
        !confirm(
    `       ${name} 데이터를 삭제할까요?`
        )
    )
        return;

    counts[name] = 0;

    //console.log(
    //    trainingClassNames
    //);

    let text = "";

    for(const label of labels) {

        text +=
    `       ${label}:${counts[label]}\n`;
    }

    document.getElementById(
        "counts"
    ).innerText =
        text;

    console.log(
        "RESET:",
        name
    );

       const newTrainingData = [];

       const newTrainingLabels = [];

       const newTrainingClassNames = [];

       for(let i = 0;
           i < trainingClassNames.length;
           i++) {

           if(
               trainingClassNames[i] !== name
           ) {

               newTrainingData.push(
                   trainingData[i]
               );

               newTrainingLabels.push(
                   trainingLabels[i]
               );

               newTrainingClassNames.push(
                   trainingClassNames[i]
               );
           }
       }

       trainingData =
           newTrainingData;

       trainingLabels =
           newTrainingLabels;

       trainingClassNames =
           newTrainingClassNames;
    };

   const defaultClasses = [

       "Mug",
       "Mouse",
       "Phone",
       "Glasses",
       "Bottle"
   ];

   if(
       !defaultClasses.includes(name)
   ) {

       container.appendChild(
           removeButton
       );
   }

    document
        .getElementById(
            "classButtons"
        )
        .appendChild(
            container
        );
}


function cropROI() {

    // console.log("CROP RUN");

    const roiRect =
        roiBox.getBoundingClientRect();

    const videoRect =
        webcamElement.getBoundingClientRect();

    const scaleX =
        webcamElement.videoWidth /
        videoRect.width;

    const scaleY =
        webcamElement.videoHeight /
        videoRect.height;

    const sw =
        roiRect.width
        * scaleX;

    const sh =
        roiRect.height
        * scaleY;

    const sx =
        (roiRect.left - videoRect.left)
        * scaleX;

    const sy =
        (roiRect.top - videoRect.top)
        * scaleY;


    cropCtx.clearRect(
        0,
        0,
        224,
        224
    );

    cropCtx.drawImage(
        webcamElement,
        sx,
        sy,
        sw,
        sh,
        0,
        0,
        224,
        224
    );

    return cropCanvas;
}

function saveROI() {

    localStorage.setItem(
        "roiLeft",
        roiBox.style.left
    );

    localStorage.setItem(
        "roiTop",
        roiBox.style.top
    );

    localStorage.setItem(
        "roiSize",
        roiSize
    );
}

function exportProject() {

    const project = {

        labels,

        counts,

        trainingData,

        trainingLabels,

        trainingClassNames,

        roiLeft:
            roiBox.style.left,

        roiTop:
            roiBox.style.top,

        roiSize
    };

    const blob =
        new Blob(

            [
                JSON.stringify(
                    project,
                    null,
                    2
                )
            ],

            {
                type:
                    "application/json"
            }
        );

    const url =
        URL.createObjectURL(
            blob
        );

    const a =
        document.createElement(
            "a"
        );

    a.href = url;

    a.download =
        "project.json";

    a.click();

    URL.revokeObjectURL(
        url
    );

    console.log(
        "Project Exported!"
    );
}

async function importProject(
    event
) {

    const file =
        event.target.files[0];

    if(!file)
        return;

    const text =
        await file.text();

    const project =
        JSON.parse(text);

    labels =
        project.labels;

    counts =
        project.counts;

    trainingData =
        project.trainingData;

    trainingLabels =
        project.trainingLabels;

    trainingClassNames =
        project.trainingClassNames;

    roiSize =
        project.roiSize;

    roiBox.style.left =
        project.roiLeft;

    roiBox.style.top =
        project.roiTop;

    roiBox.style.width =
        roiSize + "px";

    roiBox.style.height =
        roiSize + "px";

    console.log(
        "Project Imported!"
    );
}

function loadTrainingData() {

    const data =
        localStorage.getItem(
            "trainingData"
        );

    const labelsData =
        localStorage.getItem(
            "trainingLabels"
        );

    const names =
        localStorage.getItem(
            "trainingClassNames"
        );

    const savedCounts =
        localStorage.getItem(
            "counts"
        );

    if(
        data &&
        labelsData &&
        names &&
        savedCounts
    ) {

        trainingData =
            JSON.parse(data);

        trainingLabels =
            JSON.parse(labelsData);

        trainingClassNames =
            JSON.parse(names);

        counts =
            JSON.parse(savedCounts);

        let text = "";

        for(const label of labels) {

            text +=
                `${label}:${counts[label]}\n`;
        }

        document.getElementById(
            "counts"
        ).innerText = text;

        console.log(
            "LOADED COUNTS",
            counts
        );

        console.log(
            "Training data loaded"
        );
    }
}

function saveTrainingData() {

    try {

        localStorage.setItem(
            "trainingData",
            JSON.stringify(trainingData)
        );

        localStorage.setItem(
            "trainingLabels",
            JSON.stringify(trainingLabels)
        );

        localStorage.setItem(
            "trainingClassNames",
            JSON.stringify(trainingClassNames)
        );

        localStorage.setItem(
            "counts",
            JSON.stringify(counts)
        );

        console.log(
            "Training data saved"
        );

    } catch(error) {

        console.error(
            "Save failed:",
            error
        );
    }
}


