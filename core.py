
import torch
from torch import nn
from torchvision import models, transforms as T

def transform(train=False):
    ops=[T.Resize((224,224))]
    if train:
        ops += [T.RandomHorizontalFlip(),T.RandomVerticalFlip()]
    return T.Compose(ops+[T.ToTensor(),T.Normalize([.485,.456,.406],[.229,.224,.225])])

def build(name,pretrained=False):
    if name=='CNN':
        layers=[]
        c=3
        for d in (32,64,128,256):
            layers.extend([nn.Conv2d(c,d,3,padding=1,bias=False),nn.BatchNorm2d(d),
                           nn.ReLU(),nn.MaxPool2d(2)])
            c=d
        return nn.Sequential(*layers,nn.AdaptiveAvgPool2d(1),nn.Flatten(),nn.Dropout(.3),nn.Linear(c,5))
    net=models.resnet18(weights=models.ResNet18_Weights.DEFAULT if pretrained else None)
    net.fc=nn.Linear(net.fc.in_features,5)
    return net

def restore(folder,name,device='cpu'):
    model=build(name)
    model.load_state_dict(torch.load(folder/(name+'.pth'),map_location='cpu',weights_only=True))
    return model.to(device).eval()

def explain(model,image):
    layer=model[14] if isinstance(model,nn.Sequential) else model.layer4
    activations=[]
    handle=layer.register_forward_hook(lambda m,x,y: activations.append(y))
    try:
        with torch.enable_grad():
            x=transform()(image.convert('RGB')).unsqueeze(0).to(next(model.parameters()).device)
            logits=model(x)
            k=logits.argmax(1).item()
            a=activations[0]
            g=torch.autograd.grad(logits[0,k],a)[0]
            cam=(a*g.mean((2,3),keepdim=True)).sum(1,keepdim=True).relu()
            cam=nn.functional.interpolate(cam,(224,224),mode='bilinear',align_corners=False)
            return logits.softmax(1)[0].detach().cpu().numpy(),(cam/(cam.max()+1e-9))[0,0].detach().cpu().numpy()
    finally:
        handle.remove()
